#!/usr/bin/env bash
# Puts a nightly backup back: accounts, trees, keys, plans and the tree files.
#   1. On a new or wiped server, check out the same code the backup was made with and run
#      scripts/setup.sh (or copy the old .env) and scripts/deploy.sh, so the empty database has
#      every table.
#   2. ./scripts/restore.sh backups/<stamp> /path/to/backup-key.txt
# The key is the age private key kept offline; delete the copy from the server afterwards.
# Refuses to run over a database that already has accounts, so it cannot overwrite live data.
set -euo pipefail
cd "$(dirname "$0")/.."
dir="$(cd "${1:?backup folder}" && pwd)"
key="$(cd "$(dirname "${2:?key file}")" && pwd)/$(basename "$2")"

users="$(docker compose exec -T db psql -U postgres -Atc 'select count(*) from auth.users')"
[ "$users" = 0 ] || { echo "this database already has $users accounts; restore only into a fresh one" >&2; exit 1; }

docker compose stop web auth rest storage
docker compose run --rm --no-deps \
  -v "$dir:/restore:ro" -v "$key:/restore-key.txt:ro" -v ./data/storage:/storage-rw \
  jobs restore.sh /restore /restore-key.txt /storage-rw
docker compose up -d
docker compose exec -T db psql -U postgres -Atc \
  "select 'accounts='||(select count(*) from auth.users)||' trees='||(select count(*) from public.trees)||' files='||(select count(*) from storage.objects)"
