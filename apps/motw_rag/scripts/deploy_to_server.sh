#!/bin/bash
# Builds the server image here, then replaces the motw-rag container on astroserver and syncs the index.
set -euo pipefail
cd "$(dirname "$0")/.."
SERVER=astrojason@astroserver
REMOTE_HOME=/home/astrojason

[ -f .env ] || { echo "Missing .env" >&2; exit 1; }
[ -d data/chroma_db ] || { echo "No index yet. Run: uv run ingest.py" >&2; exit 1; }

trap 'rm -f motw-rag.tar changelog.txt' EXIT
git log --pretty=format:'%h%x09%ad%x09%s' --date=short -n 50 -- . > changelog.txt

docker build --platform linux/amd64 -t motw-rag:latest .
docker save -o motw-rag.tar motw-rag:latest
scp motw-rag.tar "$SERVER:/tmp/motw-rag.tar"
scp .env "$SERVER:$REMOTE_HOME/motw-rag.env"
ssh "$SERVER" "chmod 600 $REMOTE_HOME/motw-rag.env && mkdir -p $REMOTE_HOME/motw-rag-data"
rsync -az --delete data/ "$SERVER:$REMOTE_HOME/motw-rag-data/"
ssh "$SERVER" "set -e
docker load -i /tmp/motw-rag.tar
rm -f /tmp/motw-rag.tar
if docker container inspect motw-rag >/dev/null 2>&1; then docker rm -f motw-rag; fi
docker run -d --name motw-rag --restart unless-stopped --user 1000:1000 -p 8766:8766 \
  -v $REMOTE_HOME/motw-rag-data:/app/data --env-file $REMOTE_HOME/motw-rag.env motw-rag:latest"
