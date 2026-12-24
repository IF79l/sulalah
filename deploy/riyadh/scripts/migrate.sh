#!/usr/bin/env bash
# Applies supabase/migrations that this database has not seen yet, each in one transaction, and
# records them where the Supabase CLI does (supabase_migrations.schema_migrations).
set -euo pipefail
cd "$(dirname "$0")/.."
dir=../../supabase/migrations
psql() { docker compose exec -T -e PGOPTIONS='-c client_min_messages=warning' db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }

psql -c "create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations
    (version text primary key, statements text[], name text);"
done="$(psql -c 'select version from supabase_migrations.schema_migrations')"

# The tree-files buckets live in storage's tables, which the storage service creates on its first
# start. Wait for them before the first migration.
for _ in $(seq 60); do
  [ "$(psql -c "select to_regclass('storage.buckets') is not null")" = t ] && break
  sleep 2
done

applied=0
for f in "$dir"/*.sql; do
  base="$(basename "$f" .sql)"; version="${base%%_*}"; name="${base#*_}"
  grep -qx "$version" <<<"$done" && continue
  echo "applying $base"
  { cat "$f"; printf "\ninsert into supabase_migrations.schema_migrations (version, name) values ('%s', '%s');\n" "$version" "$name"; } \
    | psql -1 -f -
  applied=$((applied + 1))
done
# PostgREST rereads the schema after a change.
[ $applied -gt 0 ] && psql -c "notify pgrst, 'reload schema'"
echo "migrations: $applied applied"
