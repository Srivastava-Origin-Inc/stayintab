# Contributing to StayInTab

Thank you for helping. Bug reports, ideas for tools, fixes and new tools are all welcome.

## Before you start

- **Bugs:** open an issue with the tool, the browser and device, what you did, what you expected
  and what happened. Please do not attach private documents; a made-up file that shows the
  problem is ideal.
- **New tools or big changes:** open an issue first to agree on the idea, so your work fits.
- **Security or privacy problems:** do not open a public issue; see [SECURITY.md](SECURITY.md).

By contributing, you agree that your contribution is licensed under the Apache License 2.0, as
the project is (see section 5 of [LICENSE](LICENSE)).

## The rules every tool keeps

These are what make StayInTab trustworthy. A pull request that breaks one will not be merged.

1. **Nothing leaves the tab.** No network requests from a tool: no `fetch`, no analytics, no
   CDN, no web fonts from elsewhere. Tool frames run under `connect-src 'none'`, and the tests
   check it.
2. **Processing happens in the engine.** Real work (parsing, converting, PDF and image
   processing) is Rust compiled to WebAssembly in `crates/`. The tool page's JavaScript draws
   the interface and calls the engine.
3. **Made-up sample data only.** Every tool opens with a sample so it can be tried at once;
   samples are invented, never real people's data.
4. **Works in Chromium, Firefox and WebKit,** on desktop and phone.
5. **Plain, specific wording.** Say what the tool does and what happened, in words a non-expert
   understands; errors say what to do next.

## How a tool is put together

| Part | Where |
|---|---|
| Engine: pure Rust functions with unit tests, and `#[wasm_bindgen]` exports | `crates/sit-<name>/src/lib.rs` |
| Page copy (name, title, description, intro, steps, FAQ, related tools, frame settings) and the Guide sections shown on the page | `site/src/data/catalog/<group>/<slug>.ts`, one file per page, imported in `site/src/data/catalog/index.ts` (whose order is the menu order) |
| The tool's interface, inside the sandboxed frame | `site/public/sandbox/tools/<slug>.js` (uses the helpers in `shell.js`) |
| Styles | `site/public/sandbox/shell.css` |
| Tests | `cargo test` in the crate; `site/tests/tools.test.mjs` for behaviour in the browser |

Several pages can share one interface with different starting settings (`ui` and `preset` in
the page's catalog file), for example JPG to PDF is Images to PDF set up for photos.

A tool that needs a background worker (for example OCR or AI models) sets `worker: true`; one
that loads pdf.js lists it in `modules`. Engines that are large and rarely used load on demand
with `SIT.loadEngine`.

## Development

See the README for setup. In short:

```bash
./scripts/local-preview.sh          # build everything and serve it at http://localhost:4321/
./scripts/local-preview.sh --site-only   # after changing only site files
```

Tool frames do not work under `astro dev`; use `astro build` and `astro preview`.

## Pull requests

- Keep a pull request to one change, and explain what it does and why in the description.
- Add or update tests: an engine change needs a Rust test; a change people can see needs a check
  in `site/tests/tools.test.mjs` that does what a person would do and checks the result.
- Run, and make sure they pass:
  ```bash
  cargo test --workspace
  cd site && npx astro build && npm test
  npm run test:browsers      # Firefox and WebKit
  ```
- Write comments and copy in plain English; follow the style of the code around you.
- New third-party code, models or data must have a licence compatible with Apache 2.0; add it to
  [NOTICE](NOTICE) with its licence text beside it.

A maintainer reviews every pull request. Thank you for keeping StayInTab private, fast and
useful.
