/**
 * CONSUMER BOILERPLATE
 * This is all you need to deploy the Sheets CMS!
 */

// === 0. Initialize Library ===
// Use ScriptProperties so settings are visible in Project Settings > Script Properties
const PROPS = PropertiesService.getScriptProperties();

// Resolve the bound spreadsheet id defensively: in some trigger contexts
// `getActiveSpreadsheet()` can briefly be null, and an unguarded `.getId()` would abort
// `onOpen` before the custom menu is built.
function _spreadsheetId() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.getActive();
    return ss ? ss.getId() : null;
  } catch (e) {
    return null;
  }
}

// `CONSUMER_MANIFEST` is gone: the library declares every module itself and reads entitlement
// from this spreadsheet's `entitlement` developer metadata, so the consumer app declares nothing.

// Do NOT call ScriptApp.getOAuthToken() here: this file's top level also runs inside the
// simple `onOpen` trigger, where that call throws (no auth) and the custom menu never attaches.
// The library resolves the token lazily only when an authorized path (API/sidebar) needs it.
try {
  // The library owns the module list and its access gate; this app only supplies its identity.
  // Each optional module (e.g. Translation) is a dependency of the AIO-GAS-CMS library, so the
  // core registers the ones this spreadsheet is entitled to — the consumer names none of them.
  CRM.CORE.initialize(_spreadsheetId(), null, PROPS);
} catch (e) {
  console.error(`[consumer] core init failed (lazy retry on next call): ${(e && e.message) || e}`);
}

// === 1. Web App API Endpoints ===
function doGet(e) {
  return CRM.CORE.doGet(e);
}
function doPost(e) {
  return CRM.CORE.doPost(e);
}

// === 2. Spreadsheet Setup & Menus ===
function onOpen(e) {
  return CRM.CORE.onOpen();
}

// === 3. RPC Proxies (Required for google.script.run) ===
// Do not remove these! They pass UI requests back to the CRM library.
function getStoredProperties(k) {
  return CRM.CORE.getStoredProperties(k);
}
function updateProperty(k, v, i) {
  return CRM.CORE.updateProperty(k, v, i);
}
function submitFormRecord(s, f, st) {
  return CRM.CORE.submitFormRecord(s, f, st);
}
/**
 * Profile record as JSON text.
 *
 * `google.script.run` arrived as `null` when the object crossed the library boundary, so the
 * record is serialized here (consumer realm) and parsed again by `server-script.html`.
 *
 * @returns {string} JSON object, `"{}"` when the sheet is missing.
 */
function getProfileJson() {
  const record = CRM.CORE.getRecord("profile") || {};
  return JSON.stringify(record);
}

function getRecord(sheetName) {
  return CRM.CORE.getRecord(sheetName);
}

/**
 * Named ranges as `{ name: a1Notation }` — the Form Editor's option sources.
 *
 * @returns {Object<string, string>}
 */
function getNamedRanges() {
  return CRM.CORE.getNamedRanges();
}

/**
 * Create (or retarget) a named range for one header cell.
 *
 * @param {string} name
 * @param {number|string} sheetId
 * @param {string} cell
 * @returns {{ success: boolean, message: string }}
 */
function createNamedRange(name, sheetId, cell) {
  return CRM.CORE.createNamedRange(name, sheetId, cell);
}

// Lazy: `CRM.getMenuTrigger()` touches the spreadsheet UI, which is not available at file
// load time inside some trigger contexts. Build it only when a menu item is actually clicked.
function _trigger() {
  return CRM.getMenuTrigger();
}

// === 4. Wrapper Menu Trigger ===
function menuTriggerRunSetup() {
  _trigger().RunSetup();
}
function menuTriggerShowFormsSidebar() {
  _trigger().ShowFormsSidebar();
}
function menuTriggerShowEditorSidebar() {
  _trigger().ShowEditorSidebar();
}
function menuTriggerRefreshFormSidebar() {
  _trigger().RefreshFormSidebar();
}
function menuTriggerUnhideTranslationSheets() {
  _trigger().UnhideTranslationSheets();
}
function menuTriggerHideTranslationSheets() {
  _trigger().HideTranslationSheets();
}
function menuTriggerUnlockTranslationSheets() {
  _trigger().UnlockTranslationSheets();
}
function menuTriggerLockTranslationSheets() {
  _trigger().LockTranslationSheets();
}
function menuTriggerShowSettingsModal() {
  _trigger().ShowSettingsModal();
}
function menuTriggerShowProfileModal() {
  _trigger().ShowProfileModal();
}
function menuTriggerEnableProfileModule() {
  _trigger().EnableProfileModule();
}
function menuTriggerDisableProfileModule() {
  _trigger().DisableProfileModule();
}
function menuTriggerEnableTranslationModule() {
  _trigger().EnableTranslationModule();
}
function menuTriggerDisableTranslationModule() {
  _trigger().DisableTranslationModule();
}
function menuTriggerNativeDashboard() {
  _trigger().NativeDashboard();
}
function menuTriggerShowDocumentationDialog() {
  _trigger().ShowDocumentationDialog();
}
function menuTriggerResetScriptProperties() {
  _trigger().ResetScriptProperties();
}

/**
 * Manual smoke test for the read path — run this from the BOUND consumer project.
 *
 * The library project has no bound document and no active spreadsheet, so a
 * library-side run dies in `AppLoader._resolveSettings` on a missing
 * `SETTINGS.spreadsheetId`. Here `getActive()` exists, which is the same context
 * the add-on runs in, and the event object `doGet` expects is built manually
 * (a bare Run passes `undefined`).
 *
 * The target sheet is passed as `parameter.sheetName`, not as the path: a single
 * path segment is the *section* (`parsePathInfo` maps `parts[0]` to `section`,
 * `parts[1]` to `sheetName`), so `/vars` alone resolves no sheet.
 *
 * @param {string} [sheetName] Target sheet; defaults to the first tab.
 * @returns {GoogleAppsScript.Content.TextOutput} The JSON (or JSONP) response.
 */
function test_doGet(sheetName) {
  const ss = SpreadsheetApp.getActive();
  if (!ss) throw new Error("Open a spreadsheet, then run test_doGet from its bound project.");

  const target = sheetName || ss.getSheets()[0].getName();
  const e = {
    pathInfo: "",
    parameter: { sheetName: target, page: "1", limit: "5" },
    parameters: { page: ["1"], limit: ["5"] },
  };

  const out = CRM.CORE.doGet(e);
  Logger.log(`[test_doGet] sheet=${target}\n${out.getContent()}`);
  return out;
}

/**
 * Run this ONCE from the Apps Script editor to force the OAuth consent screen for the
 * current `oauthScopes` (e.g. after a scope change like `drive.file` → `drive`). Simple
 * triggers (`onOpen`) cannot prompt for consent, so the menu stays missing until this runs.
 *
 * @returns {string} The OAuth token (also proves the scopes are granted).
 */
function authorize() {
  return ScriptApp.getOAuthToken();
}

/**
 * DEBUG UTILITIES
 */

function debug_resetDocumentProperties() {
  PropertiesService.getDocumentProperties().deleteAllProperties();
  console.log("Document Reset complete.");
}

function debug_resetScriptProperties() {
  PROPS.deleteAllProperties();
  console.log("Script Reset complete.");
}

function debug_logAllProperties() {
  const allData = PROPS.getProperties();
  for (const key in allData) {
    console.log(`Key: ${key} -> Value: ${allData[key]}`);
  }
}

function debug_logAllCache() {
  const headersSchema = CACHE.get("HEADERS");
  console.log(`${JSON.stringify(headersSchema, null, 2)}`);
}

/**
 * Diagnostics for optional-extension wiring — run from the editor.
 *
 * The core registers the extensions this spreadsheet is entitled to during `initialize`, so
 * `registered` must contain `translation` when the document's entitlement lists it (or when there
 * is no entitlement metadata and the `MODULES` fallback applies). `translationUsable` applies the
 * full gate (declared + registered + enabled + licence).
 *
 * @returns {{ registered: string[], enabled: Object<string, boolean>, translationUsable: boolean }}
 */
function debug_moduleWiring() {
  const lib = CRM.CORE.library();
  const report = {
    registered: CRM.CORE.getRegisteredModules(),
    enabled: CRM.CORE.getModules(),
    translationUsable: lib.access.can("translation"),
  };
  console.log(JSON.stringify(report, null, 2));
  return report;
}

/**
 * LIVE CHECK — run from THIS (bound consumer) project's editor after `clasp push`.
 *
 * Proves the consumer no longer wires a module by hand: the core loads `translation` purely from
 * the spreadsheet's entitlement metadata (`type` / `modules[]`, or the `MODULES` fallback when no
 * metadata exists). "Loaded" means a factory is registered (`isModuleLoaded`), not merely that the
 * id was declared — a declaration alone appears in `registered` even without the library. The
 * wiring is correct when `loaded === declared`:
 *   - declared & not loaded -> the core's `Translation` library dependency is missing/undeployed;
 *   - not declared & loaded -> the core registered a module this document may not use.
 * Being switched off (`enabled:false`) or licence-blocked (`usable:false`) is a separate gate and
 * does not fail this check.
 *
 * @returns {{ ok: boolean, entitlement: Object|null, registered: string[], enabled: Object<string, boolean>, translation: Object }}
 */
function test_moduleWiring() {
  const lib = CRM.CORE.library();
  const entitlement = lib.app.entitlement || null;
  const translation = {
    declared: Boolean(lib.access.declaration("translation")),
    loaded: CRM.CORE.isModuleLoaded("translation"),
    enabled: lib.app.isEnabled("translation"),
    usable: lib.access.can("translation"),
  };

  // The core must have loaded exactly the modules this document is entitled to.
  const ok = translation.loaded === translation.declared;

  const report = {
    ok,
    entitlement: entitlement
      ? { type: entitlement.type, modules: entitlement.modules, expiresAt: entitlement.expiresAt }
      : null,
    registered: CRM.CORE.getRegisteredModules(),
    enabled: CRM.CORE.getModules(),
    translation,
  };
  console.log(`[test_moduleWiring] ${ok ? "PASS" : "FAIL"}\n${JSON.stringify(report, null, 2)}`);
  return report;
}

/**
 * Diagnostics for the `profile` read path — run from the editor after opening the Profile form.
 *
 * `layout` must be `kv`; `rows` is what the sheet actually holds; `record` is what the client
 * receives. A `table` layout (or empty `record`) explains an empty form.
 *
 * @returns {{ exists: boolean, layout: string|null, rows: any[][], record: Object<string, any> }}
 */
function debug_profile() {
  const lib = CRM.CORE.library();
  const sheet = lib.app.getSheet("profile");
  const report = {
    exists: Boolean(sheet),
    layout: sheet ? lib.dataService._sheetLayout("profile") : null,
    rows: sheet ? sheet.getDataRange().getValues() : [],
    record: CRM.CORE.getRecord("profile"),
  };
  console.log(JSON.stringify(report, null, 2));
  return report;
}
