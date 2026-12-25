# StayInTab

Free browser tools for PDFs, images, text, developer data and everyday calculations, at
[stayintab.com](https://stayintab.com). Every tool runs entirely in your browser: nothing you
open, paste or type is uploaded.

That is enforced, not promised. Each tool's engine is Rust compiled to WebAssembly and runs in a
sandboxed iframe whose Content Security Policy blocks every network request
(`connect-src 'none'`). The tests check it for every tool, in Chromium, Firefox and WebKit.

There are 145 tool pages, including a PDF workspace (arrange, edit, sign, redact, fill and create
forms, OCR, compress, protect), image tools (compress, resize, convert, remove background, blur
faces), developer tools (JSON, XML, YAML, SQL, regex, JWT, diff) and calculators. The full list,
with what each page does, is in [`site/src/data/catalog/`](site/src/data/catalog/) and at
[stayintab.com/llms.txt](https://stayintab.com/llms.txt).

## How it works

```
crates/sit-*/             one Rust crate per engine: pure functions, wasm-bindgen exports, unit tests
scripts/build-wasm.sh     builds every crate to site/public/sandbox/pkg/<crate>/ (wasm embedded in bytes.js)
site/                     Astro static site
  src/data/catalog/       one file per tool page, <group>/<slug>.ts: page copy, FAQ, metadata,
                          frame settings and Guide sections; index.ts lists them in menu order
  src/data/tools.ts       the groups, the home page's most used tools, and lookups over the catalog
  src/pages/[slug].astro  a tool page: title, sandboxed frame, Guide, structured data
  src/pages/sandbox/      the page that runs inside the frame (strict CSP, noindex)
  public/sandbox/         shell.js and shell.css shared by all tools; tools/<name>.js per tool UI
  public/_headers         response headers (the CSP for /sandbox/* among them)
  build/pwa.mjs           app icons, web app manifest and service worker, written after the build
  tests/                  browser and build tests
```

### The privacy model

1. The engine is WebAssembly embedded in the tool page, so nothing is fetched after it loads
   (OCR language data and the AI models load from this site, once, on demand).
2. The frame is `sandbox="allow-scripts allow-downloads"` without `allow-same-origin`: the tool
   cannot read the surrounding page, its cookies or its storage.
3. The frame's CSP has `connect-src 'none'` and `form-action 'none'`, set both as a meta tag and
   as a response header. Workers are refused except in tools marked `worker: true`, which may
   start a `blob:` worker that inherits the same offline policy.
4. Downloads leave the frame over a private `MessageChannel` given to it by the page, not as
   window messages other scripts could read.
5. Analytics (Cloudflare Web Analytics, cookieless) run only on the surrounding page, never in a
   tool frame.
6. Offline and installable: a service worker (`site/build/sw.js`) keeps copies of the site's
   pages, styles and fonts. Browsers keep service workers out of sandboxed frames, so it never
   sees a tool frame; the frames work offline from the browser's ordinary cache, because every
   file they load, the frame page included, has a versioned URL and is cached for a year.

`site/tests/sandbox.test.mjs` opens every tool and checks that a request from inside the frame,
or from a worker it starts, is blocked.

## Build and run

The quickest way, on macOS or Linux:

```bash
./scripts/local-preview.sh
```

It checks for Node, Rust, the WebAssembly target and `wasm-bindgen`, offers to install what is
missing, builds the engines and the site, and serves it at http://localhost:4321/.
`--site-only` skips the Rust build; `--test` runs the tests first; `--help` lists the rest.

By hand, with Rust (and the `wasm32-unknown-unknown` target), `wasm-bindgen-cli` 0.2.100 and
Node 22:

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.100 --locked
cargo test --workspace
./scripts/build-wasm.sh
cd site && npm ci && npx astro build && npx astro preview
```

The tool frames do not work under `astro dev`: its dev server injects scripts the sandbox CSP
refuses. Use `astro build` and `astro preview`.

## Tests

```bash
cargo test --workspace            # engines
cd site
npm test                          # build checks, sandbox, theme, export, Guide, tool, phone-width and offline tests (Chromium)
npm run test:browsers             # the browser tests again in Firefox and WebKit
```

The tool tests (`site/tests/tools.test.mjs`) drive each tool like a person would and check the
files it produces. The phone tests (`site/tests/phone.test.mjs`) open every page at phone width
and check nothing scrolls sideways. The offline tests (`site/tests/offline.test.mjs`) serve the
build with the production headers, stop the server and check that tools opened before still work.
Pull requests run all of them in GitHub Actions.

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how
a tool is put together and what a pull request needs, and
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). To report a security or privacy problem, see
[SECURITY.md](SECURITY.md).

## Deploying

The live site is built by GitHub Actions and deployed to Cloudflare Pages on every push to
`main`. `scripts/cloudflare-setup.sh` sets up the Pages project, domain and repository secrets
once; `scripts/check-live.mjs` checks the live site after each deploy (crawlers get pages, not
challenges; no script from an undisclosed host; tool frames keep their network-blocking header).

## Licence

Apache License 2.0: see [LICENSE](LICENSE). Third-party works included in the site and engines,
and their licences, are listed in [NOTICE](NOTICE).

The licence covers the code, not the StayInTab name or logo. If you publish a modified copy,
please give it a different name.
