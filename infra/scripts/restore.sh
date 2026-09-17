#!/usr/bin/env sh
# Restore a dump. Destructive - it drops the current schema first.
#   ./restore.sh backups/m3allem-20260818-120000.sql.gz
set -e
[ -z "$1" ] && { echo "usage: restore.sh <dump.sql.gz>"; exit 1; }
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

printf 'This DROPS the current database. Type yes to continue: '
read -r ans
[ "$ans" = "yes" ] || exit 1

gunzip -c "$1" | docker compose --project-directory "$ROOT" exec -T postgres \
  psql -U "${POSTGRES_USER:-m3allem}" -d "${POSTGRES_DB:-m3allem}"

echo "restored from $1"
