#!/usr/bin/env bash
# Releases Keeper's Files (apps/motw_rag): deploys the server to astroserver, then builds the desktop app.
#
#   scripts/release-motw-rag.sh            both steps
#   scripts/release-motw-rag.sh server     only the server
#   scripts/release-motw-rag.sh desktop    only the desktop app
#
# After building, the desktop step offers to install Keeper's Files.app into /Applications. It asks
# before replacing an existing copy, and skips the question with a message when not run in a terminal.
#
# It checks everything both steps need first, so it stops before deploying if the desktop build
# could not follow.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$ROOT/apps/motw_rag"
step="${1:-all}"

case "$step" in
  all|server|desktop) ;;
  *) echo "Usage: $0 [server|desktop]" >&2; exit 2 ;;
esac

problems=()
need() { command -v "$1" >/dev/null 2>&1 || problems+=("$1 is not installed ($2)"); }

if [ "$step" != desktop ]; then
  need docker "needed to build the server image"
  need ssh "needed to reach astroserver"
  need scp "needed to reach astroserver"
  need rsync "needed to sync the index to astroserver"
  [ -f "$APP/.env" ] || problems+=("apps/motw_rag/.env is missing (copied to the server)")
  [ -d "$APP/data/chroma_db" ] || problems+=("apps/motw_rag/data/chroma_db is missing (run: cd apps/motw_rag && uv run ingest.py)")
fi
if [ "$step" != server ]; then
  need npm "needed to build the desktop app"
  need cargo "needed to build the desktop app (https://rustup.rs)"
fi

if [ ${#problems[@]} -gt 0 ]; then
  printf 'Cannot release yet:\n' >&2
  printf '  - %s\n' "${problems[@]}" >&2
  exit 1
fi

if [ "$step" != desktop ]; then
  echo "==> Deploying the server to astroserver"
  "$APP/scripts/deploy_to_server.sh"
fi

if [ "$step" != server ]; then
  echo "==> Building the desktop app"
  "$APP/scripts/build_desktop.sh"
  BUNDLE="$APP/tauri-app/src-tauri/target/release/bundle/macos/Keeper's Files.app"
  echo "==> Built: $BUNDLE"
  [ -d "$BUNDLE" ] || { echo "The build finished but $BUNDLE does not exist" >&2; exit 1; }
  DEST="/Applications/Keeper's Files.app"
  if [ ! -t 0 ]; then
    echo "==> Not installed: no terminal to ask in. Copy it yourself: cp -R \"$BUNDLE\" /Applications/"
  else
    if [ -d "$DEST" ]; then
      read -r -p "Replace the installed $DEST (version $(defaults read "$DEST/Contents/Info" CFBundleShortVersionString 2>/dev/null || echo unknown))? [y/N] " answer
    else
      read -r -p "Install $DEST? [y/N] " answer
    fi
    case "$answer" in
      [yY]*)
        if pgrep -f "$DEST/Contents/MacOS" >/dev/null 2>&1; then
          echo "Keeper's Files is running: quit it, then run this again." >&2
          exit 1
        fi
        rm -rf "$DEST"
        cp -R "$BUNDLE" "$DEST"
        echo "==> Installed $DEST" ;;
      *) echo "==> Not installed" ;;
    esac
  fi
fi

echo "==> Done"
