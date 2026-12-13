/**
 * Client entry — empty starter.
 *
 * The `gas` build wraps this module into an Apps Script HTML partial
 * (or a standalone bundle when `clients.standalone = true`).
 * Add your UI here.
 */
document.addEventListener("DOMContentLoaded", () => {
  const app = document.getElementById("app");
  if (app) app.textContent = "Ready";
});
