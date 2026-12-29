#!/bin/sh
# Nightly backup: the whole database and the tree files, sealed with age to a public key whose
# private half is NOT on the server (Faisal keeps it offline). Kept here for BACKUP_KEEP_DAYS
# days and copied to object storage in the same region when BACKUP_REMOTE is set.
set -eu
umask 077
: "${BACKUP_AGE_RECIPIENT:?BACKUP_AGE_RECIPIENT is not set, no backup made}"
stamp="$(date -u +%Y%m%d-%H%M%S)"
dir="/backups/$stamp"
mkdir -p "$dir"
trap 'rm -f "$dir"/*.partial' EXIT

# The whole database, as the database's own superuser so nothing is left out.
PGUSER=supabase_admin pg_dump -h "$POSTGRES_HOST" -d postgres -Fc \
  | age -r "$BACKUP_AGE_RECIPIENT" > "$dir/db.dump.age.partial"
# The tree files (already encrypted per tree; sealed again so file names stay private too).
tar -C /storage -cf - . | age -r "$BACKUP_AGE_RECIPIENT" > "$dir/storage.tar.age.partial"

for f in "$dir"/*.partial; do mv "$f" "${f%.partial}"; done
( cd "$dir" && sha256sum *.age > SHA256SUMS )
echo "[backup] $stamp $(du -sh "$dir" | cut -f1)"

if [ -n "${BACKUP_REMOTE:-}" ]; then
  rclone copy "$dir" "remote:$BACKUP_REMOTE/$stamp" --s3-no-check-bucket
  echo "[backup] copied to $BACKUP_REMOTE/$stamp"
fi

# Keep the last N days here. The bucket keeps its own copies by its retention rule.
find /backups -mindepth 1 -maxdepth 1 -type d -mtime +"${BACKUP_KEEP_DAYS:-14}" -exec rm -rf {} +
