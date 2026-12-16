#!/usr/bin/env bash
# Builds the browser version (WebAssembly + WebGL 2) into web/dist/.
# Needs the Emscripten SDK: source /path/to/emsdk/emsdk_env.sh first (or set EMSDK).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$HERE")"
if ! command -v emcmake >/dev/null; then
  if [ -n "${EMSDK:-}" ] && [ -f "$EMSDK/emsdk_env.sh" ]; then source "$EMSDK/emsdk_env.sh" >/dev/null; else
    echo "emcmake not found: install the Emscripten SDK and source emsdk_env.sh" >&2; exit 1; fi
fi
emcmake cmake -S "$ROOT" -B "$ROOT/build-web" -DCMAKE_BUILD_TYPE=Release >/dev/null
cmake --build "$ROOT/build-web" -j"$(nproc 2>/dev/null || echo 4)"
OUT="$HERE/dist"
rm -rf "$OUT"; mkdir -p "$OUT"
cp "$ROOT/build-web/dustline.js" "$ROOT/build-web/dustline.wasm" "$OUT/"
cp "$HERE/shell.html" "$OUT/index.html"
echo "web build: $OUT (serve the folder over http, e.g. python3 -m http.server -d \"$OUT\")"
ls -la "$OUT"
