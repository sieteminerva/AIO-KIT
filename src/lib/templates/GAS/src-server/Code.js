/**
 * Minimal Apps Script server entry — empty starter.
 *
 * Add your own endpoints here. When the AIO-GAS-CMS option is selected this file is
 * replaced with the consumer bootstrap that calls `CRM.CORE.*`.
 */

/**
 * @param {GoogleAppsScript.Events.DoGet} e
 * @returns {GoogleAppsScript.HTML.HtmlOutput}
 */
function doGet(e) {
  return HtmlService.createHtmlOutput("AIO GAS app is running.");
}

/**
 * @param {GoogleAppsScript.Events.DoPost} e
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function doPost(e) {
  return ContentService.createTextOutput(
    JSON.stringify({ ok: true }),
  ).setMimeType(ContentService.MimeType.JSON);
}
