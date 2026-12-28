#!/bin/bash
# CI only. Run inside a disposable backup container with an isolated database.
set -euo pipefail
export PGHOST=db PGUSER=linienblick PGPASSWORD
PGPASSWORD=$(cat /run/db-key/password)
age-keygen -o /tmp/key.txt 2>/dev/null
export AGE_RECIPIENT
AGE_RECIPIENT=$(age-keygen -y /tmp/key.txt)
file=$(bash /backup.sh)
test -s "$file"
target="test_restore_$RANDOM$RANDOM"
createdb "$target"
trap 'dropdb "$target"' EXIT
age --decrypt -i /tmp/key.txt "$file" | pg_restore --exit-on-error --no-owner --no-acl -d "$target"
query="SELECT public_key FROM vapid_keys"
original=$(psql -d linienblick -Atc "$query")
test -n "$original"
test "$original" = "$(psql -d "$target" -Atc "$query")"
echo 'Verschlüsselte Sicherung und Wiederherstellung OK'
