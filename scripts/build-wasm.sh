#!/usr/bin/env bash
# Build every tool crate to WebAssembly and write it where the sandbox pages load it.
# Output per crate: site/public/sandbox/pkg/<crate>/{<crate>.js,bytes.js}
# The .wasm bytes are embedded in bytes.js so the sandbox needs no network fetch
# (its CSP is connect-src 'none').
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=site/public/sandbox/pkg
rm -rf "$OUT"
for dir in crates/sit-*; do
  grep -q cdylib "$dir/Cargo.toml" || continue   # shared library crates have no page of their own
  crate=$(basename "$dir"); lib=${crate//-/_}
  # One crate at a time: a workspace build would merge features (for example, turn the image
  # engine's page exports back on inside the PDF engine) and make every engine bigger.
  # Per-crate settings from [package.metadata.stayintab] (see crates/sit-bgai/Cargo.toml).
  simd=$(grep -q '^wasm-simd = true' "$dir/Cargo.toml" && echo 1 || echo 0)
  lazy=$(sed -n 's/^lazy-global = "\(.*\)"/\1/p' "$dir/Cargo.toml")
  glue=$(grep -q '^worker-glue = true' "$dir/Cargo.toml" && echo 1 || echo 0)
  tdir=target
  if [ "$simd" = 1 ]; then
    # Separate target folder: different compiler flags must not rebuild the other engines.
    tdir=target/simd
    RUSTFLAGS="-C target-feature=+simd128" CARGO_TARGET_DIR=$tdir cargo build --release --target wasm32-unknown-unknown -p "$crate"
  else
    cargo build --release --target wasm32-unknown-unknown -p "$crate"
  fi
  dest="$OUT/$crate"
  if [ -n "$lazy" ]; then
    wasm-bindgen --target no-modules --no-modules-global "$lazy" --no-typescript --out-dir "$dest" "$tdir/wasm32-unknown-unknown/release/$lib.wasm"
  else
    wasm-bindgen --target no-modules --no-typescript --out-dir "$dest" "$tdir/wasm32-unknown-unknown/release/$lib.wasm"
  fi
  if command -v wasm-opt >/dev/null; then wasm-opt -Os -o "$dest/${lib}_bg.wasm" "$dest/${lib}_bg.wasm"; fi
  # Main engines set self.__SIT_WASM; on-demand ones set self.__SIT_WASM_<global> so both can load.
  { printf 'self.__SIT_WASM%s="' "${lazy:+_$lazy}"; base64 < "$dest/${lib}_bg.wasm" | tr -d '\n'; printf '";\n'; } > "$dest/bytes.js"
  mv "$dest/$lib.js" "$dest/engine.js"
  # wasm-bindgen declares the namespace with `let`, which is not a property of self: expose it.
  if [ -n "$lazy" ]; then printf '\nself.%s = %s;\n' "$lazy" "$lazy" >> "$dest/engine.js"; fi
  # On-demand engines can run in a background worker (SIT.workerEngine). A worker started from the
  # sandboxed frame may not load scripts in every browser (Safari refuses its importScripts), so
  # bytes.js also carries the engine's glue code as text, to build the worker from.
  if [ -n "$lazy" ]; then
    node -e 'const [f, g] = process.argv.slice(1); process.stdout.write(`self.__SIT_GLUE_${g}=${JSON.stringify(require("fs").readFileSync(f, "utf8"))};\n`)' "$dest/engine.js" "$lazy" >> "$dest/bytes.js"
  fi
  # A main engine can carry it too (worker-glue = true), as self.__SIT_GLUE (SIT.mainWorker).
  if [ -z "$lazy" ] && [ "$glue" = 1 ]; then
    node -e 'process.stdout.write(`self.__SIT_GLUE=${JSON.stringify(require("fs").readFileSync(process.argv[1], "utf8"))};\n`)' "$dest/engine.js" >> "$dest/bytes.js"
  fi
  rm "$dest/${lib}_bg.wasm"
  printf '%-16s %6s KB\n' "$crate" "$(( $(wc -c < "$dest/bytes.js") / 1024 ))"
done
