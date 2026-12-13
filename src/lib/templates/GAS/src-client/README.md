# Client

Browser entry for the Apps Script web app. Source lives in `src-client/` and is compiled by
the `gas` Vite modes into `src-server/client/*.html` (or a standalone static app when
`clients.standalone = true` in `build.config.json`).

- `main.js` — entry module.
- `style.css` — global stylesheet.
