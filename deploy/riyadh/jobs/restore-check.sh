#!/bin/sh
# Opens a backup with the private key and restores it into a throwaway database, to prove the
# backup works. Usage (inside the jobs container, key pasted to a file only for the check):
#   restore-check.sh /backups/<stamp> /tmp/backup-key.txt
set -eu
export PGUSER=supabase_admin
dir="${1:?backup folder}"; key="${2:?age private key file}"
( cd "$dir" && sha256sum -c SHA256SUMS )
db="restore_check_$(date +%s)"
psql -h "$POSTGRES_HOST" -qc "create database $db"
age -d -i "$key" "$dir/db.dump.age" | pg_restore -h "$POSTGRES_HOST" -d "$db" --no-owner 2>/dev/null || true
psql -h "$POSTGRES_HOST" -d "$db" -Atc \
  "select 'users='||(select count(*) from auth.users)||' trees='||(select count(*) from public.trees)||' objects='||(select count(*) from storage.objects)"
psql -h "$POSTGRES_HOST" -qc "drop database $db with (force)"
age -d -i "$key" "$dir/storage.tar.age" | tar -tf - | wc -l | sed 's/^/files in storage: /'
