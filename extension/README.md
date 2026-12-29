# StayInTab Chrome extension

A toolbar button that finds StayInTab's tools and opens the one you pick on stayintab.com.

- **No permissions.** It reads no pages, sees no browsing and sends nothing: the tool list ships
  inside the extension, and opening a tool is an ordinary new tab.
- **Shortcut:** Ctrl+Shift+Y (Cmd+Shift+Y on a Mac).

Build (from `site/`, after `npm ci`):

    node ../scripts/build-extension.mjs

This writes `extension/dist/` (load it at chrome://extensions with "Load unpacked") and
`extension/stayintab-extension-<version>.zip` for the Chrome Web Store. Raise `version` in
`src/manifest.json` before each upload.
