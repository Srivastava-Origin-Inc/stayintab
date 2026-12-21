#!/usr/bin/env bash
# How well do Protect and Unlock PDF warn about damaged files? Run after ./scripts/build-wasm.sh and
# `npm ci` in site/. Needs macOS (cupsfilter) and Ghostscript (gs) for two of the sources.
#
#   ./scripts/pdf-damage-study/run.sh
#
# Makes PDFs with four producers (Chrome, macOS printing, Ghostscript, this engine; two of them
# password-protected), damages each 129 ways (cut off at 1-99% of its length, 30 random byte
# overwrites), and scores the engine's page check against pdf.js run on the copy the person would
# download (its drawing, words and fonts against the original's). Prints, per source: incomplete
# downloads warned about and missed; complete downloads given the "damaged" warning (should be 0)
# or the softer "may look different" note, and how many of those pdf.js confirms lost a font file.
# SEED=... picks a different set of overwrites, to check the rules were not fitted to one set.
# December 2026, five seeds: every incomplete download warned about (163-172 per run), no complete
# one given the warning. The soft note goes with fonts or pictures whose data is gone or fails its
# checksum. crates/sit-pdf/tests/damaged.rs keeps real-producer files from the study as tests.
set -euo pipefail
cd "$(dirname "$0")"
export WORK="${WORK:-${TMPDIR:-/tmp}/sit-pdf-damage}"
mkdir -p "$WORK/src"
cupsfilter letter.txt > "$WORK/src/quartz-text.pdf" 2>/dev/null
node make-sources.mjs
gs -q -dNOPAUSE -dBATCH -sDEVICE=pdfwrite -sOutputFile="$WORK/src/gs-report.pdf" "$WORK/src/chrome-report.pdf"
gs -q -dNOPAUSE -dBATCH -sDEVICE=pdfwrite -sOwnerPassword=own -sUserPassword=pw123 -dEncryptionR=3 -dKeyLength=128 \
  -sOutputFile="$WORK/src/gs-protected.pdf" "$WORK/src/chrome-report.pdf"
node evaluate.mjs
echo "Per-file results: $WORK/results.json"
