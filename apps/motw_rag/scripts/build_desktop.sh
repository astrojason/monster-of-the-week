#!/bin/bash
# Builds Keeper's Files.app for the server on astroserver.
# Set VITE_API_URL=http://localhost:8766 to use one running on this Mac instead.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION="$(cat VERSION)"
export VITE_API_URL="${VITE_API_URL:-http://astroserver:8766}"
cd tauri-app
npm ci
npm run tauri build -- --config "{\"version\":\"$VERSION\"}"
echo "Built $VERSION: $PWD/src-tauri/target/release/bundle/macos/"
