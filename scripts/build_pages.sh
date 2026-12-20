#!/usr/bin/env bash
set -euo pipefail

# Build Cloudflare Pages distribution (dist/) including docs/ and _worker.js/ directory.
# Author: Prof Ash (ash@keyexchange.org)
# Version: 2.1.0

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT}"

npm run build

rm -rf dist/docs dist/_worker.js
mkdir -p dist/docs dist/_worker.js
cp -a docs/site/. dist/docs/
cp deploy/cloudflare/index.js dist/_worker.js/index.js
cp deploy/cloudflare/workerCore.js dist/_worker.js/workerCore.js
cp public/wasm/pazzle_core.wasm dist/_worker.js/pazzle_core.wasm

find dist -name ".DS_Store" -delete
echo "Built Cloudflare Pages bundle in dist/ (with docs/ and _worker.js/)."
