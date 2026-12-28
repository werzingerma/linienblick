#!/bin/bash
set -euo pipefail
umask 077

# Never write the plaintext dump or a private age key to the backup volume.
args=(-p)
if [[ -n "${AGE_RECIPIENT:-}" ]]; then
  [[ "$AGE_RECIPIENT" == age1* ]] || { echo "Expected a public age recipient" >&2; exit 1; }
  args=(-r "$AGE_RECIPIENT")
fi
export PGPASSWORD
PGPASSWORD=$(cat /run/db-key/password)
tmp=$(mktemp /backups/.linienblick-XXXXXXXX)
trap 'rm -f -- "$tmp"' EXIT
file="/backups/linienblick-$(date -u +%Y%m%dT%H%M%SZ)-${tmp##*-}.dump.age"
pg_dump --host=db --username=linienblick --dbname=linienblick --no-owner --no-acl --format=custom \
  | age "${args[@]}" > "$tmp"
mv -- "$tmp" "$file"
echo "$file"
