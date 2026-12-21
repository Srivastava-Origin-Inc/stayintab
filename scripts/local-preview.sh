#!/usr/bin/env bash
# Build StayInTab and open it in your browser, on your own computer. Nothing is deployed.
#
#   ./scripts/local-preview.sh              build everything, serve, open the browser
#   ./scripts/local-preview.sh --site-only  skip the Rust/WebAssembly build (only site files changed)
#   ./scripts/local-preview.sh --test       also run the test suite before serving
#   ./scripts/local-preview.sh --no-open    do not open the browser
#   ./scripts/local-preview.sh --port 4400  serve on another port (default 4321)
#   ./scripts/local-preview.sh --yes        install anything missing without asking
#
# Works on macOS (Homebrew) and Linux. Anything missing is installed only after you agree.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)

WASM_BINDGEN_VERSION=0.2.100   # must match the wasm-bindgen pinned in Cargo.toml
NODE_MAJOR=22
PORT=4321
SITE_ONLY=0; TEST=0; OPEN=1; YES=0

while [ $# -gt 0 ]; do
  case "$1" in
    --site-only) SITE_ONLY=1 ;;
    --test) TEST=1 ;;
    --no-open) OPEN=0 ;;
    --yes|-y) YES=1 ;;
    --port) shift; PORT="${1:?--port needs a number}" ;;
    -h|--help) sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $1 (try --help)" >&2; exit 2 ;;
  esac
  shift
done

bold() { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok() { printf '  \033[32m✓\033[0m %s\n' "$*"; }
fail() { printf '\n\033[31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
ask() {
  [ "$YES" = 1 ] && return 0
  printf '  %s [y/N] ' "$1"
  read -r reply </dev/tty || reply=
  case "$reply" in [yY]*) return 0 ;; *) return 1 ;; esac
}
have() { command -v "$1" >/dev/null 2>&1; }
OS=$(uname -s)

# ---------- Prerequisites ----------
bold "Checking tools"

# Rust tools installed by rustup live here; a fresh install is not on PATH until a new shell.
[ -f "$HOME/.cargo/env" ] && . "$HOME/.cargo/env"

# Node
node_major() { node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; }
if ! have node || [ "$(node_major)" -lt "$NODE_MAJOR" ]; then
  if [ "$OS" = Darwin ] && have brew; then
    ask "Node $NODE_MAJOR or newer is needed. Install node@$NODE_MAJOR with Homebrew?" || fail "Install Node $NODE_MAJOR from nodejs.org, then run this again."
    brew install "node@$NODE_MAJOR"
    export PATH="$(brew --prefix "node@$NODE_MAJOR")/bin:$PATH"
    echo "  Tip: add this to ~/.zshrc to keep it: export PATH=\"$(brew --prefix "node@$NODE_MAJOR")/bin:\$PATH\""
  else
    fail "Node $NODE_MAJOR or newer is needed. Install it from nodejs.org (or Homebrew on a Mac), then run this again."
  fi
fi
ok "Node $(node -v)"

if [ "$SITE_ONLY" = 0 ]; then
  # Rust
  # Homebrew's rustup is "keg-only": installed but not on PATH. Use it if it is there.
  for d in /opt/homebrew/opt/rustup/bin /usr/local/opt/rustup/bin; do
    if ! have rustup && [ -x "$d/rustup" ]; then export PATH="$d:$PATH"; fi
  done
  if ! have cargo || ! have rustup; then
    ask "Rust is needed to build the tools. Install it with rustup (rust-lang.org's installer)?" || fail "Install Rust from https://rustup.rs, then run this again."
    curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal
    . "$HOME/.cargo/env"
  fi
  # A second Rust (for example Homebrew's "rust" formula) earlier on PATH would build without the
  # WebAssembly target that rustup added. Put rustup's own toolchain first for this build.
  toolchain_bin=$(dirname "$(rustup which cargo)")
  if [ "$(command -v cargo)" != "$toolchain_bin/cargo" ]; then
    echo "  Another Rust is first on your PATH ($(command -v cargo)); using rustup's for this build."
  fi
  export PATH="$toolchain_bin:$HOME/.cargo/bin:$PATH"
  ok "$(rustc --version) (rustup)"

  if ! rustup target list --installed | grep -qx wasm32-unknown-unknown; then
    echo "  Adding the WebAssembly target"
    rustup target add wasm32-unknown-unknown
  fi
  [ -d "$(rustc --print sysroot)/lib/rustlib/wasm32-unknown-unknown" ] \
    || fail "The WebAssembly target is missing from $(rustc --print sysroot). Run: rustup target add wasm32-unknown-unknown"
  ok "WebAssembly target"

  # wasm-bindgen must be exactly the pinned version, or the build fails with a schema mismatch.
  current=$(wasm-bindgen --version 2>/dev/null | awk '{print $2}' || true)
  if [ "$current" != "$WASM_BINDGEN_VERSION" ]; then
    if [ -n "$current" ]; then msg="wasm-bindgen $current is installed; this project needs $WASM_BINDGEN_VERSION. Replace it?"
    else msg="wasm-bindgen $WASM_BINDGEN_VERSION is needed (a few minutes to compile, once). Install it?"; fi
    ask "$msg" || fail "Run: cargo install wasm-bindgen-cli --version $WASM_BINDGEN_VERSION --locked --force"
    cargo install wasm-bindgen-cli --version "$WASM_BINDGEN_VERSION" --locked --force
  fi
  ok "wasm-bindgen $WASM_BINDGEN_VERSION"
fi

# ---------- Build ----------
branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "?")
bold "Building branch $branch ($(git rev-parse --short HEAD 2>/dev/null || echo 'no git'))"

if [ "$SITE_ONLY" = 1 ]; then
  [ -d site/public/sandbox/pkg ] || fail "No tool engines built yet. Run once without --site-only."
  ok "Skipping the WebAssembly build (--site-only)"
else
  echo "  Building tool engines (the first build takes a few minutes)"
  ./scripts/build-wasm.sh
  ok "Tool engines built"
fi

cd "$ROOT/site"
# Reinstall packages only when the lock file changed since the last install.
if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  echo "  Installing site packages"
  npm ci --no-audit --no-fund
fi
npx astro build >/dev/null
ok "Site built into site/dist ($(find dist -name index.html | wc -l | tr -d ' ') pages)"

if [ "$TEST" = 1 ]; then
  bold "Running tests"
  npx playwright install chromium >/dev/null
  npm test
fi

# ---------- Serve ----------
URL="http://localhost:$PORT/"
bold "Serving at $URL  (press Ctrl+C to stop)"
echo "  Try: ${URL}merge-pdf/  ${URL}compress-image/  ${URL}resize-image/  ${URL}word-counter/"
if [ "$OPEN" = 1 ]; then
  # Open the browser once the server answers.
  ( for _ in $(seq 1 50); do
      if curl -s -o /dev/null "$URL"; then
        if [ "$OS" = Darwin ]; then open "$URL"; elif have xdg-open; then xdg-open "$URL" >/dev/null 2>&1; fi
        break
      fi
      sleep 0.2
    done ) &
fi
exec npx astro preview --ignore-lock --port "$PORT"
