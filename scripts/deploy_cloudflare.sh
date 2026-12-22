#!/usr/bin/env bash
set -euo pipefail

# Deploy Pazzle to Cloudflare Pages via containerized Wrangler.
# Author: Prof Ash (ash@keyexchange.org)
# Version: 2.2.0

PROJECT_NAME="pazzle"
WRANGLER_VERSION="4.86.0"
BRANCH="${1:-main}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if ! [[ "${BRANCH}" =~ ^[A-Za-z0-9._/-]+$ ]]; then
  echo "Error: invalid branch name '${BRANCH}'." >&2
  exit 1
fi

if [ ! -d "${ROOT}/dist/_worker.js" ]; then
  bash "${ROOT}/scripts/build_pages.sh"
fi

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ] || [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
  echo "Error: set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID in the environment before running." >&2
  exit 1
fi

podman run --rm \
  -v "${ROOT}/dist:/dist:ro" \
  -w /tmp \
  -e CLOUDFLARE_API_TOKEN="${CLOUDFLARE_API_TOKEN}" \
  -e CLOUDFLARE_ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID}" \
  -e PAGES_PROJECT="${PROJECT_NAME}" \
  -e PAGES_BRANCH="${BRANCH}" \
  -e WRANGLER_VERSION="${WRANGLER_VERSION}" \
  docker.io/library/node:20-alpine \
  sh -c 'cp -a /dist /tmp/dist_clean && find /tmp/dist_clean -name ".DS_Store" -delete && npx -y "wrangler@${WRANGLER_VERSION}" pages deploy /tmp/dist_clean --project-name="${PAGES_PROJECT}" --branch="${PAGES_BRANCH}" --commit-dirty=true'
