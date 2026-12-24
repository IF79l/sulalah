#!/usr/bin/env bash
# Writes deploy/riyadh/.env with fresh secrets, once, on the server. Asks for the domains.
# Run again later and it refuses, so secrets are never replaced by accident.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] && { echo ".env already exists; edit it by hand instead." >&2; exit 1; }

ask() { local v; read -rp "$1: " v; echo "$v"; }
APP_DOMAIN="${APP_DOMAIN:-$(ask 'Site domain (e.g. sulalah.sa)')}"
API_DOMAIN="${API_DOMAIN:-api.$APP_DOMAIN}"
ACME_EMAIL="${ACME_EMAIL:-$(ask 'Email for the TLS certificate')}"

rand() { openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | head -c "${1:-40}"; }
b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
jwt() { # role, secret
  local now exp h p s
  now=$(date +%s); exp=$((now + 10 * 365 * 24 * 3600))
  h=$(printf '{"alg":"HS256","typ":"JWT"}' | b64url)
  p=$(printf '{"role":"%s","iss":"supabase","iat":%s,"exp":%s}' "$1" "$now" "$exp" | b64url)
  s=$(printf '%s.%s' "$h" "$p" | openssl dgst -sha256 -hmac "$2" -binary | b64url)
  printf '%s.%s.%s' "$h" "$p" "$s"
}

JWT_SECRET=$(rand 64)
umask 077
cat > .env <<ENV
# سُلالة, production server. Secrets: keep a copy in a password manager, never in git or chat.
APP_DOMAIN=$APP_DOMAIN
API_DOMAIN=$API_DOMAIN
ACME_EMAIL=$ACME_EMAIL

POSTGRES_PASSWORD=$(rand 40)
JWT_SECRET=$JWT_SECRET
# Sign-in tokens last 10 minutes and renew on their own; a signed out token dies with it.
JWT_EXPIRY=600
ANON_KEY=$(jwt anon "$JWT_SECRET")
SERVICE_ROLE_KEY=$(jwt service_role "$JWT_SECRET")
CRON_SECRET=$(rand 40)
SEND_SMS_HOOK_SECRET=v1,whsec_$(openssl rand -base64 32)

# Test numbers for checking before launch, as 966500000001:123456 (several: comma between). Empty this on launch day.
SMS_TEST_OTP=

# Backups (docs/PRODUCTION-RIYADH.md, "النسخ الاحتياطي"): the age public key, and the bucket.
BACKUP_AGE_RECIPIENT=
BACKUP_REMOTE=
BACKUP_S3_ENDPOINT=
BACKUP_S3_ACCESS_KEY=
BACKUP_S3_SECRET_KEY=

# Shown in the browser, so they are build settings.
MOYASAR_PUBLISHABLE_KEY=
PRIVACY_EMAIL=
ENV

[ -f .env.app ] || cp .env.app.example .env.app
chmod 600 .env .env.app
mkdir -p data/db data/storage data/caddy backups
echo "Wrote .env and .env.app. Fill the app's keys in .env.app, then run scripts/deploy.sh"
