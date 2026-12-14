#!/bin/bash
# Builds Keeper's Files.app. Set VITE_API_URL=http://astroserver:8766 to use the deployed server.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION="$(cat VERSION)"
cd tauri-app
npm ci
npm run tauri build -- --config "{\"version\":\"$VERSION\"}"
echo "Built $VERSION: $PWD/src-tauri/target/release/bundle/macos/"
