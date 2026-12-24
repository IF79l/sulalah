#!/usr/bin/env bash
# Brings the server up to the code in this folder: builds the app, starts everything, applies new
# migrations, and keeps the previous app image so a bad release can be rolled back.
#   ./scripts/deploy.sh            build and start what is checked out
#   ./scripts/deploy.sh rollback   go back to the app image before the last deploy
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || { echo "run scripts/setup.sh first" >&2; exit 1; }

if [ "${1:-}" = rollback ]; then
  docker image inspect sulalah-web:previous >/dev/null
  docker tag sulalah-web:previous sulalah-web:latest
  docker compose up -d --no-build web
  echo "rolled back to the previous app"; exit 0
fi

docker image inspect sulalah-web:latest >/dev/null 2>&1 && docker tag sulalah-web:latest sulalah-web:previous
docker compose build
docker compose up -d db auth rest storage
./scripts/migrate.sh
docker compose up -d
docker image prune -f >/dev/null
docker compose ps --format 'table {{.Service}}\t{{.Status}}'
