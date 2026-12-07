import { AioFileOperation } from "./FileOperation.class.js";
import mammoth from "mammoth";
import pdf from "pdf-parse";
import { readFile } from "fs/promises";
import { extname } from "path";
import { AiServiceProviders, ChatMessage } from "./AiServiceProviders.js";
import fetch from "node-fetch";

export interface InsertOptions {
  [key: string]: string;
}

export interface MatchOptions {
  matchCase?: boolean;
  keyword: string | RegExp; // Allow both string and regex
}

export interface AnalyzeResult {
  characterCount: number;
  wordCount: number;
  lineCount: number;
  uniqueWords?: number; // New: Count of unique words
}

export interface TranslateOptions {
  /** Source language code (e.g. 'en' or 'en-US'). Empty/omitted = auto-detect. */
  source?: string;
  /** Apps Script web app URL. Defaults to `process.env.TRANSLATE_APP_URL`. */
  url?: string;
  /** Shared secret sent as the `key` parameter. Defaults to `process.env.TRANSLATE_APP_KEY`. */
  key?: string;
  /** Max characters per request chunk. Defaults to 4000. */
  maxChunkSize?: number;
  /** Per-request timeout in milliseconds. Defaults to 30000. */
  timeoutMs?: number;
  /** Max retry attempts per chunk for transient failures. Defaults to 3. */
  retries?: number;
  /** Base delay (ms) for exponential backoff. Defaults to 500. */
  baseDelayMs?: number;
}

/**
 * Error thrown by the Apps Script translate request that carries whether the
 * failure is worth retrying. Transient failures (throttling, 5xx, network,
 * timeouts, HTML error pages) are retryable; permanent ones (401/400) are not.
 */
class RetryableError extends Error {
  constructor(
    message: string,
    public readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'RetryableError';
  }
}

/**
 * Escapes special characters in a string for use in a regular expression
 * @param string The string to escape
 * @returns The escaped string
 * @example
 * escapeRegExp("Hello World!") // returns "Hello World\!"
 */
function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // $& means the whole matched string
}

export type AioTextProcessorMethods = 'summarized' | 'translate' | 'split' | 'findMatch' | 'purify' | 'analyze' | 'replace' | 'merge';

/**
 * @class AioTextProcessor
 * The `AioTextProcessor` class provides a suite of methods for processing text files, including reading, summarizing, translating, splitting, merging, comparing, purifying, analyzing, finding matches, and replacing text.
 * It summarizes via a multi-provider AI chain (Google, Groq, OpenRouter) and translates via a free Google Apps Script REST endpoint.
 *
 * @example
 * ```typescript
 * import { AioTextProcessor } from './TextProcessor.class';
 *
 * async function main() {
 *   const processor = new AioTextProcessor();
 *
 *   // Summarize a file
 *   await processor.summarized('path/to/your/file.txt', { maxLength: 100, showStatistic: true });
 *   console.log('Summarized:', processor.content);
 *
 *   // Translate a file
 *   await processor.translate('path/to/your/file.txt', 'en-US');
 *   console.log('Translated:', processor.content);
 *
 *   // Split a file into chunks
 *   await processor.split('path/to/your/file.txt', 1000);
 *   console.log('Split:', processor.content);
 *
 *   // Merge multiple files
 *   await processor.merge('path/to/file1.txt', 'path/to/file2.txt');
 *   console.log('Merged:', processor.content);
 *
 *   // Compare two files
 *   await processor.compare('path/to/file1.txt', 'path/to/file2.txt');
 *   console.log('Compared:', processor.content);
 *
 *   // Purify a file (remove extra whitespace)
 *   await processor.purify('path/to/your/file.txt');
 *   console.log('Purified:', processor.content);
 *
 *   // Analyze a file
 *   await processor.analyze('path/to/your/file.txt');
 *   console.log('Analyzed:', processor.content);
 *
 *   // Find matches in a file
 *   await processor.findMatch('path/to/your/file.txt', { keyword: 'example', matchCase: false });
 *   console.log('Matches:', processor.content);
 *
 *   // Replace text in a file
 *   const replaceOptions = [
 *     { "{name}": "John Doe" },
 *     { "{date}": "2024-01-01" },
 *   ];
 *   await processor.replace('path/to/your/file.txt', replaceOptions);
 *   console.log('Replaced:', processor.content);
 * }
 *
 * main().catch(console.error);
 * ```
 *
 * @class AioTextProcessor
 * @extends AioFileOperation
 *
 * @property {string} content - The processed text content.
 * @property {any} options - Additional options for text processing.
 *
 * @see {@link AioTextProcessor.constructor }  - Builds the AI provider chain.
 * @see {@link AioTextProcessor.summarized }  - Summarizes the content of a text file via a multi-provider AI chain.
 * @see {@link AioTextProcessor.translate }  - Translates the content of a text file via the free Google Apps Script REST endpoint.
 * @see {@link AioTextProcessor.read }  - Reads the content of a file, handling different file types (.docx, .pdf, .txt).
 * @see {@link AioTextProcessor.merge }  - Merges the content of multiple files into a single string.
 * @see {@link AioTextProcessor.split }  - Splits the content of a text file into chunks of a specified size.
 * @see {@link AioTextProcessor.compare }  - Compares the content of two files and identifies the differences.
 * @see {@link AioTextProcessor.purify }  - Removes extra whitespace from the content of a text file.
 * @see {@link AioTextProcessor.analyze }  - Analyzes the content of a text file to provide statistics.
 * @see {@link AioTextProcessor.findMatch }  - Finds matches of a keyword or pattern within the text.
 * @see {@link AioTextProcessor.replace }  - Replaces specified tags in a file with corresponding values.
 * @see {@link AioTextProcessor.format }  - Formats the content of a file (currently not implemented).
 *
 * @interface InsertOptions - Defines the structure for insert options.
 * @interface MatchOptions - Defines the structure for match options.
 * @interface AnalyzeResult - Defines the structure for analysis results.
 *
 * @type {AioTextProcessorMethods} - Defines the available methods in `AioTextProcessor`.
 *
 * @throws {Error} Throws an error if there is an issue with file reading, API requests, or invalid input.
 *
 * @see {@link https://www.npmjs.com/package/mammoth|Mammoth}
 * @see {@link https://www.npmjs.com/package/pdf-parse|Pdf-parse}
 */


export class AioTextProcessor extends AioFileOperation {
  private _output: string = "";
  private _options: any;
  private _ai: AiServiceProviders;

  /**
   * Constructor for the AioTextProcessor class.
   *
   * Calls the parent class (AioFileOperation) constructor and builds the AI
   * provider chain (primary + fallbacks) from the available environment keys.
   */
  constructor() {
    super();
    this._ai = AiServiceProviders.fromEnv();
  }

  // TODO we'll use it later
  set options(value: string) {
    this._options = value;
  }

  get options(): string {
    return this._options;
  }

  /**
   * Summarizes the content of a text file using a multi-provider AI chain
   * (Google Gemini primary, Groq and OpenRouter as fallbacks). Providers are
   * tried in order until one succeeds; failures are logged as it falls through.
   *
   * @param {string} filePath - The path to the file to summarize.
   * @param {object} [options] - Optional summarization settings.
   * @param {number} [options.maxLength] - Max tokens for the summary. Defaults to 1024.
   * @param {boolean} [options.showStatistic] - Reserved, not currently used.
   * @returns {Promise<AioTextProcessor>} - Resolves to the instance with the summary in `content`.
   *
   * @example
   * ```typescript
   * const processor = new AioTextProcessor();
   * await processor.summarized('path/to/your/file.txt', { maxLength: 200 });
   * console.log(processor.content);
   * ```
   */
  async summarized(filePath: string, options?: { maxLength?: number, showStatistic?: boolean }): Promise<this | undefined> {
    try {
      const content = await this.read(filePath);

      if (!this._ai.available) {
        const message = "No AI provider configured. Set GOOGLE_AI_STUDIO_API_KEY, GROQ_API_KEY, or OPEN_ROUTER_API_KEY.";
        console.warn(message);
        this.content = message;
        return this;
      }

      const prompt = `Summarize the following text:\n\n${content}\n\nSummary:`;
      const messages: ChatMessage[] = [{ role: "user", content: prompt }];
      const summary = await this._ai.chat(messages, {
        system: "You are a concise summarizer. Reply with the summary only.",
        maxTokens: options?.maxLength ?? 1024,
        temperature: 0.2,
      });

      this.content = summary.trim();
      return this;
    } catch (error) {
      console.error(`Error summarizing file ${filePath}:`, error);
      this.content = `Error summarizing file ${filePath}: ` + (error as Error).message;
      return this;
    }
  }

  /**
   * Translates the content of a text file using the free Google Apps Script
   * web-app REST endpoint (backed by `LanguageApp.translate`), avoiding Cloud
   * Translation API billing.
   *
   * The endpoint URL and shared secret are read from `TRANSLATE_APP_URL` and
   * `TRANSLATE_APP_KEY` (or passed via `options`). Large files are split into
   * chunks so each REST call stays within the Apps Script payload limits.
   *
   * @param {string} filePath - The path to the file to translate.
   * @param {string} [targetLanguage='id-ID'] - Target language code. Region is
   *   stripped automatically (`en-US` -> `en`) since `LanguageApp` expects
   *   ISO-639-1 codes.
   * @param {TranslateOptions} [options] - Optional endpoint/override settings.
   * @returns {Promise<AioTextProcessor>} - Resolves to the instance with the
   *   translated content stored in `content`.
   *
   * @example
   * ```typescript
   * process.env.TRANSLATE_APP_URL = 'https://script.google.com/macros/s/.../exec';
   * process.env.TRANSLATE_APP_KEY = 'AIO-KIT-@123';
   * const processor = new AioTextProcessor();
   * await processor.translate('path/to/your/file.txt', 'en-US');
   * console.log(processor.content);
   * ```
   */
  async translate(filePath: string, targetLanguage: string = 'id-ID', options: TranslateOptions = {}): Promise<AioTextProcessor> {
    const url = options.url || process.env.TRANSLATE_APP_URL;
    const key = options.key || process.env.TRANSLATE_APP_KEY;
    const target = this.normalizeLang(targetLanguage);
    const source = options.source ? this.normalizeLang(options.source) : '';
    const maxChunkSize = options.maxChunkSize ?? 4000;
    const timeoutMs = options.timeoutMs ?? 30000;
    const retries = options.retries ?? 3;
    const baseDelayMs = options.baseDelayMs ?? 500;

    if (!url || !key) {
      const message = 'Translate endpoint is not configured. Set TRANSLATE_APP_URL and TRANSLATE_APP_KEY, or pass them via options.';
      console.warn(message);
      this.content = message;
      return this;
    }

    try {
      const content = await this.read(filePath);
      const chunks = this.chunkText(content, maxChunkSize);
      const translated: string[] = [];

      for (const chunk of chunks) {
        translated.push(await this.translateChunk(chunk, source, target, url, key, timeoutMs, retries, baseDelayMs));
      }

      this.content = translated.join('');
      return this;
    } catch (error) {
      console.error(`Error translating file ${filePath}:`, error);
      this.content = `Error translating file ${filePath}: ` + (error as Error).message;
      return this;
    }
  }

  /**
   * Normalizes a language code to ISO-639-1 (e.g. `en-US` -> `en`) because
   * `LanguageApp.translate` does not accept region subtags.
   * @private
   */
  private normalizeLang(code: string): string {
    return (code || '').split(/[-_]/)[0].toLowerCase();
  }

  /**
   * Splits text into chunks no longer than `max`, preferring paragraph, then
   * line, then sentence boundaries. Concatenating the chunks reproduces the
   * original text exactly.
   * @private
   */
  private chunkText(text: string, max: number): string[] {
    if (text.length <= max) return [text];
    const chunks: string[] = [];
    let rest = text;
    while (rest.length > max) {
      let cut = rest.lastIndexOf('\n\n', max);
      if (cut <= 0) cut = rest.lastIndexOf('\n', max);
      if (cut <= 0) {
        // Keep the sentence terminator inside the previous chunk so the
        // translator never sees a chunk that starts with punctuation.
        cut = Math.max(
          rest.lastIndexOf('. ', max),
          rest.lastIndexOf('! ', max),
          rest.lastIndexOf('? ', max),
        ) + 1;
      }
      if (cut <= 0) cut = max;
      chunks.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    if (rest.length) chunks.push(rest);
    return chunks;
  }

  /**
   * Sends a single chunk to the Apps Script endpoint, retrying transient
   * failures (throttling, 5xx, network errors, timeouts, HTML error pages)
   * with exponential backoff + jitter. Permanent failures such as bad or
   * missing credentials fail fast without retrying.
   * @private
   */
  private async translateChunk(
    text: string,
    source: string,
    target: string,
    url: string,
    key: string,
    timeoutMs: number,
    maxRetries = 3,
    baseDelayMs = 500,
  ): Promise<string> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, source, target, key }),
          signal: controller.signal as any,
        });

        const raw = await response.text();
        let data: any;
        try {
          data = JSON.parse(raw);
        } catch {
          // Apps Script often returns an HTML throttle/error page with HTTP 200.
          throw new RetryableError(
            `Invalid JSON response (HTTP ${response.status}): ${raw.slice(0, 200)}`,
            response.status === 200 || response.status === 429 || response.status >= 500,
          );
        }

        if (!response.ok || data.error) {
          const errMsg = String(data.error || raw);
          const retryable =
            response.status === 429 ||
            response.status >= 500 ||
            /too many times|service invoked|rate limit|timeout|try again/i.test(errMsg);

          throw new RetryableError(
            `Translate endpoint error (HTTP ${response.status}): ${errMsg}`,
            retryable,
          );
        }

        if (typeof data.translatedText !== 'string') {
          throw new RetryableError(`Unexpected response payload: ${raw.slice(0, 200)}`, false);
        }

        return data.translatedText;
      } catch (error) {
        lastError = error;

        // Plain errors (network/timeout/abort) are transient; RetryableError
        // controls its own fate. Permanent errors fail fast.
        const retryable = error instanceof RetryableError ? error.retryable : true;
        if (!retryable || attempt === maxRetries) {
          break;
        }
      } finally {
        clearTimeout(timer);
      }

      // Exponential backoff + jitter: 500ms, ~1000ms, ~2000ms.
      const delay = baseDelayMs * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    throw lastError;
  }




  /**
   * Reads the content of a file, handling different file types.
   * @param filePath The path to the file.
   * @returns The text content of the file.
   */
  async read(filePath: string): Promise<string> {
    const fileExtension = extname(filePath).toLowerCase();
    try {
      if (fileExtension === ".docx") {
        const buffer = await readFile(filePath);
        const result = await mammoth.extractRawText({ buffer });
        // console.log('mammoth result:', result);
        return result.value;
      } else if (fileExtension === ".pdf") {
        const buffer = await readFile(filePath);
        const data = await pdf(buffer);
        // console.log('pdf-parse result:', data);
        return data.text;
      } else {
        return await super.read(filePath);
      }
    } catch (error) {
      console.error(`Error reading file ${filePath}:`, error);
      throw error;
    }
  }



  /**
   * Merges the content of multiple files into a single string.
   *
   * This method takes an array of file paths and reads the content of each file.
   * The content of each file is concatenated with a newline character and the
   * resulting string is stored in the `content` property of the
   * `AioTextProcessor` instance.
   *
   * @param {...string} filePaths - The paths to the files to merge.
   * @returns {Promise<AioTextProcessor>} - A promise that resolves to the
   *   `AioTextProcessor` instance with the merged content.
   * @throws {Error} Throws an error if there is an issue reading any of the
   *   files.
   *
   * @example
   * const processor = new AioTextProcessor();
   * await processor.merge('path/to/file1.txt', 'path/to/file2.txt');
   * console.log(processor.content); // Output the merged content
   */
  async merge(...filePaths: string[]): Promise<AioTextProcessor> {
    let mergedContent = "";
    for (const filePath of filePaths) {
      try {
        const content = await this.read(filePath);
        mergedContent += content + "\n"; // Add a newline between files
        this.content = mergedContent;
        // console.log('merged content :', this.content);
      } catch (error) {
        console.error(`Error reading file ${filePath}:`, error);
        throw error;
      }
    }
    return this;
  }


  /**
   * Splits the content of a text file into chunks of a specified size.
   *
   * This method reads the content of a file and divides it into smaller
   * chunks, each containing a maximum number of characters defined by `chunkSize`.
   * The resulting chunks are stored in the `content` property of the
   * `AioTextProcessor` instance as an array of strings.
   *
   * @param {string} filePath - The path to the file to split.
   * @param {number} chunkSize - The maximum number of characters per chunk.
   * @returns {Promise<AioTextProcessor>} - A promise that resolves to the
   *   `AioTextProcessor` instance with the split content.
   * @throws {Error} Throws an error if there is an issue reading the file or
   *   splitting the content.
   *
   * @example
   * ```typescript
   * 
   *    const processor = new AioTextProcessor();
   *    await processor.split('path/to/your/file.txt', 1000);
   *    console.log(processor.content); // Output: ['Chunk 1...', 'Chunk 2...', ...]
   * 
   * ```
   */
  async split(filePath: string, chunkSize: number): Promise<AioTextProcessor> {
    const results = [];
    try {
      chunkSize = Number(chunkSize);
      const content = await this.read(filePath);
      const numChunks = Math.ceil(content.length / chunkSize);
      for (let i = 0; i < numChunks; i++) {
        const start = i * chunkSize;
        const end = Math.min((i + 1) * chunkSize, content.length);
        const chunk = content.substring(start, end);
        results.push(chunk);
      }
      this.content = results;
      return this;
    } catch (error) {
      console.error(`Error splitting file ${filePath}:`, error);
      throw error;
    }
  }


  /**
   * Compares the content of two files and identifies the differences between them.
   *
   * This method reads the content of two files, compares them line by line, and
   * identifies the lines that are different. The differences are then stored in
   * the `content` property of the `AioTextProcessor` instance.
   *
   * @param {...string[]} filePaths - The paths to the two files to compare.
   * @returns {Promise<AioTextProcessor>} - A promise that resolves to the `AioTextProcessor` instance with the comparison results.
   * @throws {Error} Throws an error if more than two file paths are provided or if there is an issue reading the files.
   *
   * @example
   * ```typescript
   * 
   *    const processor = new AioTextProcessor();
   *    await processor.compare('path/to/file1.txt', 'path/to/file2.txt');
   *    console.log(processor.content);
   *    // Example output:
   *    // [
   *    //   'Line 3:',
   *    //   '- This is line 3 from file1.',
   *    //   '+ This is line 3 from file2.',
   *    //   'Line 5:',
   *    //   '- This is line 5 from file1.',
   *    //   '+ This is line 5 from file2.'
   *    // ]
   * 
   * ```
   */
  async compare(...filePaths: string[]): Promise<AioTextProcessor> {
    if (filePaths.length > 2) {
      throw new Error("You can only compare two files at a time.");
    }
    try {
      const content1 = await this.read(filePaths[0]);
      const content2 = await this.read(filePaths[1]);
      const lines1 = content1.split(/\r\n|\r|\n/);
      const lines2 = content2.split(/\r\n|\r|\n/);
      const diff: string[] = [];

      const maxLength = Math.max(lines1.length, lines2.length);
      for (let i = 0; i < maxLength; i++) {
        const line1 = lines1[i] || "";
        const line2 = lines2[i] || "";
        if (line1 !== line2) {
          diff.push(`Line ${i + 1}:`);
          diff.push(`- ${line1}`);
          diff.push(`+ ${line2}`);
        }
      }
      this.content = diff;
      return this;
    } catch (error) {
      console.error(`Error comparing files ${filePaths[0]} and ${filePaths[1]}:`, error);
      throw error;
    }
  }


  /**
   * Removes extra whitespace (multiple spaces, tabs, newlines) from the content of a text file.
   *
   * This method reads the content of a file and removes any extra whitespace characters,
   * replacing multiple spaces, tabs, and newlines with a single space. It also trims any
   * leading or trailing whitespace.
   *
   * @param {string} filePath - The path to the file to purify.
   * @returns {Promise<AioTextProcessor>} - A promise that resolves to the AioTextProcessor instance with the purified content.
   * @throws {Error} Throws an error if there is an issue reading the file or purifying the content.
   * @example
   * ```typescript
   * 
   *    await processor.purify('path/to/your/file.txt');
   * 
   * ```
   */
  async purify(filePath: string): Promise<AioTextProcessor> {
    try {
      const content = await this.read(filePath);
      // Remove extra whitespace (multiple spaces, tabs, newlines)
      const purifiedContent = content.replace(/\s+/g, " ").trim();
      this.content = purifiedContent;
      return this;
    } catch (error) {
      console.error(`Error purifying file ${filePath}:`, error);
      throw error;
    }
  }


  /**
   * Analyzes the content of a text file to provide statistics such as character count, word count, line count, and unique word count.
   *
   * This method reads the content of a file and performs various analyses to extract statistical information.
   * It calculates the total number of characters, words, and lines in the file. Additionally, it determines the number of unique words present in the file.
   *
   * @param {string} filePath - The path to the file to analyze.
   * @returns {Promise<AioTextProcessor>} - A promise that resolves to the AioTextProcessor instance with the analysis results stored in the `content` property.
   * The `content` property will be an object of type `AnalyzeResult`.
   * @throws {Error} Throws an error if there is an issue reading the file or performing the analysis.
   *
   * @example
   * ```typescript
   * 
   *    const processor = new AioTextProcessor();
   *    await processor.analyze('path/to/your/file.txt');
   *    console.log(processor.content); 
   *    // Output: { characterCount: 1234, wordCount: 250, lineCount: 20, uniqueWords: 180 }
   * 
   * ```
   */
  async analyze(filePath: string): Promise<AioTextProcessor> {
    try {
      const content = await this.read(filePath);
      const characterCount = content.length;
      const wordCount = content.trim().split(/\s+/).filter(word => word.length > 0).length;
      const lineCount = content.split(/\r\n|\r|\n/).length;
      const uniqueWords = new Set(content.toLowerCase().match(/\b\w+\b/g)).size;
      this.content = { characterCount, wordCount, lineCount, uniqueWords } as AnalyzeResult;
      return this;
    } catch (error) {
      console.error(`Error analyzing file ${filePath}:`, error);
      throw error;
    }
  }




  /**
   * Finds matches of a keyword or pattern within the text.
   * @param filePath The path to the file to search.
   * @param matchOptions Options for the search (keyword, case sensitivity).
   * @returns An array of matching lines.
   * @example
   * ```typescript
   * 
   *    const processor = new AioTextProcessor();
   *    await processor.findMatch('path/to/your/file.txt', {keyword: 'lies'});
   *    console.log(processor.content); // Output: ['line 1', 'line 2', 'line 3']
   * 
   * ```
   */
  async findMatch(filePath: string, matchOptions: MatchOptions): Promise<AioTextProcessor> {
    try {
      const content = await this.read(filePath);
      const lines = content.split(/\r\n|\r|\n/);
      const matchingLines: string[] = [];
      const { keyword, matchCase = true } = matchOptions;
      const regex = keyword instanceof RegExp ? keyword : new RegExp(keyword, matchCase ? "" : "i");

      for (const line of lines) {
        if (regex.test(line)) {
          matchingLines.push(line);
        }
      }
      this.content = matchingLines;

      return this;
    } catch (error) {
      console.error(`Error finding matches in file ${filePath}:`, error);
      throw error;
    }
  }


  /**
   * Replaces specified tags in a file with corresponding values.
   *
   * This method reads the content of a file and replaces all occurrences of
   * specified tags with their corresponding values. The tags and their values
   * are provided as an array of key-value pairs.
   *
   * @param {string} filePath - The path to the file to modify.
   * @param {{ [key: string]: string }[]} replaceOptions - An array of objects, where each object represents a tag-value pair for replacement.
   * @returns {Promise<AioTextProcessor>} - A promise that resolves to the AioTextProcessor instance with the modified content.
   * @throws {Error} Throws an error if `replaceOptions` is not an array or if there is an issue reading or modifying the file.
   *
   * @example
   * ```typescript
   * 
   *    const processor = new AioTextProcessor();
   *    const replaceOptions = [
   *      { "{name}": "John Doe" },
   *      { "{date}": "2024-01-01" },
   *    ];
   *    await processor.replace('path/to/your/file.txt', replaceOptions);
   *    console.log(processor.content); // Output the modified text with replacements
   * 
   * ```
   */

  async replace(filePath: string, replaceOptions: { [key: string]: string }[]): Promise<AioTextProcessor> {
    try {
      const content = await this.read(filePath);
      let modifiedContent = content;

      if (!Array.isArray(replaceOptions)) {
        throw new Error("replaceOptions must be an array of key-value pairs.");
      }

      for (const option of replaceOptions) {
        for (const tag in option) {
          const value = option[tag];
          const escapedTag = escapeRegExp(tag);
          modifiedContent = modifiedContent.replace(new RegExp(escapedTag, "g"), value);
        }
      }

      this.content = modifiedContent;
      return this;
    } catch (error) {
      console.error(`Error replacing text in file ${filePath}:`, error);
      throw error;
    }
  }


  async format(filePath: string) {
    return this;
  }

}
