#!/bin/sh
# Restores a Postgres dump made by backup.sh, plus the uploads archive from the
# same run if there is one. Replaces the current data.
#
#   restore.sh db-2026-11-01T120000Z.dump   (a file name inside /backups)
#   restore.sh latest

set -eu

DIR=/backups
export PGPASSWORD="$POSTGRES_PASSWORD"

FILE="${1:?usage: restore.sh <db-*.dump | latest>}"
if [ "$FILE" = "latest" ]; then
    FILE="$(ls -1 "$DIR"/db-*.dump 2>/dev/null | sort | tail -n 1)"
    [ -n "$FILE" ] || { echo "No backups in $DIR" >&2; exit 1; }
else
    FILE="$DIR/$(basename "$FILE")"
fi
[ -f "$FILE" ] || { echo "Not found: $FILE" >&2; exit 1; }

echo "Restoring $FILE into $POSTGRES_DB..."
pg_restore -h postgres -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner "$FILE"

stamp="$(basename "$FILE" .dump)"
UPLOADS="$DIR/uploads-${stamp#db-}.tar.gz"
if [ -f "$UPLOADS" ]; then
    echo "Restoring $UPLOADS..."
    tar -xzf "$UPLOADS" -C /
fi
echo "Restore done."
