#!/usr/bin/env sh
# pg_dump into backups/. Verify with restore.sh before relying on it.
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DIR="$(dirname "$0")/../../backups"
mkdir -p "$DIR"
STAMP=$(date +%Y%m%d-%H%M%S)
OUT="$DIR/m3allem-$STAMP.sql.gz"

docker compose --project-directory "$ROOT" exec -T postgres \
  pg_dump --clean --if-exists -U "${POSTGRES_USER:-m3allem}" "${POSTGRES_DB:-m3allem}" | gzip > "$OUT"

echo "$OUT"
