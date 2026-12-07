import fetch from "node-fetch";

export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatOptions {
  /** Override the provider's default model. */
  model?: string;
  /** Max tokens to generate. Defaults to 1024. */
  maxTokens?: number;
  /** Sampling temperature. Defaults to 0.2. */
  temperature?: number;
  /** Appended as a system instruction for providers that support it. */
  system?: string;
  /** Per-request timeout in milliseconds. Defaults to 30000. */
  timeoutMs?: number;
}

export interface Provider {
  readonly name: string;
  chat(messages: ChatMessage[], options?: ChatOptions): Promise<string>;
}

interface GeminiSpec {
  name: string;
  kind: "gemini";
  env: string;
  model: string;
}

interface OpenAISpec {
  name: string;
  kind: "openai";
  env: string;
  baseUrl: string;
  model: string;
}

type Spec = GeminiSpec | OpenAISpec;

/**
 * Default provider chain, ordered primary -> fallback. Each entry is skipped
 * automatically when its environment key is absent, so the chain adapts to the
 * keys that actually exist in `.env`.
 */
const DEFAULT_CHAIN: Spec[] = [
  {
    name: "google",
    kind: "gemini",
    env: "GOOGLE_AI_STUDIO_API_KEY",
    model: "gemini-flash-lite-latest",
  },
  {
    name: "groq",
    kind: "openai",
    env: "GROQ_API_KEY",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "qwen/qwen3.8-27b",
  },
  {
    name: "openrouter",
    kind: "openai",
    env: "OPEN_ROUTER_API_KEY",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "google/gemma-4-26b-a4b-it:free",
  },
];

/**
 * Minimal JSON-over-HTTP helper with an AbortController timeout.
 * Throws a descriptive error on non-2xx or non-JSON responses.
 */
async function requestJson(url: string, init: any, timeoutMs: number): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal as any });
    const raw = await response.text();
    let data: any;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error(`Invalid JSON (HTTP ${response.status}): ${raw.slice(0, 200)}`);
    }
    if (!response.ok) {
      const message = data?.error?.message ?? data?.error ?? raw;
      throw new Error(
        `HTTP ${response.status}: ${typeof message === "string" ? message : JSON.stringify(message).slice(0, 200)}`,
      );
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Google Gemini provider using the Generative Language REST API.
 * Roles `user`/`assistant` map to `user`/`model`; `system` becomes
 * `systemInstruction`.
 */
class GeminiProvider implements Provider {
  constructor(
    public readonly name: string,
    private readonly config: { apiKey: string; model: string },
  ) { }

  async chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
    const system =
      options.system ??
      messages
        .filter((m) => m.role === "system")
        .map((m) => m.content)
        .join("\n\n");

    const contents = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));

    const body: any = {
      contents,
      generationConfig: {
        temperature: options.temperature ?? 0.2,
        maxOutputTokens: options.maxTokens ?? 1024,
      },
    };
    if (system) body.systemInstruction = { parts: [{ text: system }] };

    const model = options.model ?? this.config.model;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.config.apiKey}`;
    const data = await requestJson(
      url,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      options.timeoutMs ?? 30000,
    );

    const text = (data?.candidates?.[0]?.content?.parts ?? [])
      .map((part: any) => part?.text)
      .filter(Boolean)
      .join("");

    if (!text.trim()) throw new Error("Gemini returned an empty response");
    return text;
  }
}

/**
 * OpenAI-compatible chat completions provider (Groq, OpenRouter, ...).
 */
class OpenAICompatProvider implements Provider {
  constructor(
    public readonly name: string,
    private readonly config: { apiKey: string; baseUrl: string; model: string },
  ) { }

  async chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
    const body = {
      model: options.model ?? this.config.model,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? 1024,
    };

    const data = await requestJson(
      `${this.config.baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify(body),
      },
      options.timeoutMs ?? 30000,
    );

    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      throw new Error(`${this.name} returned an empty response`);
    }
    return text;
  }
}

/**
 * Multi-provider AI facade with automatic fallback.
 *
 * Builds an ordered chain of providers from the environment (Google Gemini
 * primary, Groq and OpenRouter as fallbacks). `chat()` walks the chain and
 * returns the first successful response, logging provider failures as it goes.
 *
 * Environment:
 * - `GOOGLE_AI_STUDIO_API_KEY` — Gemini (primary)
 * - `GROQ_API_KEY` — Groq (fallback 1)
 * - `OPEN_ROUTER_API_KEY` — OpenRouter (fallback 2)
 * - `AI_PROVIDER_ORDER` — optional comma list to reorder/restrict, e.g. `groq,google`
 * - `AI_MODEL_<NAME>` — optional model override, e.g. `AI_MODEL_GOOGLE`
 *
 * @example
 * ```typescript
 * const ai = AiServiceProviders.fromEnv();
 * const text = await ai.chat([{ role: "user", content: "Summarize: ..." }]);
 * console.log(ai.names); // e.g. ['google', 'groq', 'openrouter']
 * ```
 */
export class AiServiceProviders {
  private constructor(private readonly providers: Provider[]) { }

  /**
   * Builds the provider chain from environment variables, skipping any provider
   * whose key is missing and honoring `AI_PROVIDER_ORDER` / `AI_MODEL_<NAME>`.
   */
  static fromEnv(): AiServiceProviders {
    const wanted = process.env.AI_PROVIDER_ORDER
      ?.split(",")
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean);

    let specs = DEFAULT_CHAIN.slice();
    if (wanted && wanted.length > 0) {
      specs = wanted
        .map((name) => DEFAULT_CHAIN.find((spec) => spec.name === name))
        .filter((spec): spec is Spec => Boolean(spec));
    }

    const providers: Provider[] = [];
    for (const spec of specs) {
      const apiKey = process.env[spec.env];
      if (!apiKey) continue;
      const model = process.env[`AI_MODEL_${spec.name.toUpperCase()}`] || spec.model;
      if (spec.kind === "gemini") {
        providers.push(new GeminiProvider(spec.name, { apiKey, model }));
      } else {
        providers.push(
          new OpenAICompatProvider(spec.name, { apiKey, baseUrl: spec.baseUrl, model }),
        );
      }
    }

    return new AiServiceProviders(providers);
  }

  /** Names of the active providers, in priority order. */
  get names(): string[] {
    return this.providers.map((provider) => provider.name);
  }

  /** `true` when at least one provider is configured. */
  get available(): boolean {
    return this.providers.length > 0;
  }

  /**
   * Sends the conversation to providers in order, returning the first success.
   * Throws an aggregated error when every provider fails.
   */
  async chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
    if (!this.providers.length) {
      throw new Error(
        "No AI provider configured. Set GOOGLE_AI_STUDIO_API_KEY, GROQ_API_KEY, or OPEN_ROUTER_API_KEY.",
      );
    }

    const errors: string[] = [];
    for (const provider of this.providers) {
      try {
        return await provider.chat(messages, options);
      } catch (error) {
        const reason = (error as Error).message;
        errors.push(`${provider.name}: ${reason}`);
        console.warn(`[ai] ${provider.name} failed, trying next -> ${reason}`);
      }
    }

    throw new Error(`All AI providers failed:\n- ${errors.join("\n- ")}`);
  }
}
