#!/usr/bin/env sh
# pg_dump into backups/. Verify with restore.sh before relying on it.
set -e
DIR="$(dirname "$0")/../../backups"
mkdir -p "$DIR"
STAMP=$(date +%Y%m%d-%H%M%S)
OUT="$DIR/m3allem-$STAMP.sql.gz"

docker compose -f "$(dirname "$0")/../docker-compose.yml" exec -T postgres \
  pg_dump -U "${POSTGRES_USER:-m3allem}" "${POSTGRES_DB:-m3allem}" | gzip > "$OUT"

echo "$OUT"
