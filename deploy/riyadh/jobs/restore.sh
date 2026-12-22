#!/bin/sh
# Loads a backup into the freshly installed database (run by scripts/restore.sh, which stops the
# services first). Usage: restore.sh <backup folder> <age private key file> <storage folder>
set -eu
dir="${1:?backup folder}"; key="${2:?key file}"; storage="${3:?storage folder}"
export PGUSER=supabase_admin PGDATABASE=postgres PGHOST="$POSTGRES_HOST" PGOPTIONS="-c client_min_messages=warning"
( cd "$dir" && sha256sum -c SHA256SUMS )

# Empty what the fresh install put there (plans, settings, migration records), then load the
# rows of the four schemas that hold our data.
psql -v ON_ERROR_STOP=1 -q <<'SQL'
do $$ declare t text; begin
  for t in select format('%I.%I', schemaname, tablename) from pg_tables
           where schemaname in ('auth', 'storage', 'public', 'supabase_migrations')
  loop execute 'truncate ' || t || ' cascade'; end loop;
end $$;
SQL
age -d -i "$key" "$dir/db.dump.age" > /tmp/db.dump
pg_restore -d postgres --data-only --disable-triggers -n auth -n storage -n public -n supabase_migrations /tmp/db.dump
rm -f /tmp/db.dump

find "$storage" -mindepth 1 -delete
age -d -i "$key" "$dir/storage.tar.age" | tar -x -C "$storage"
echo "restored"
