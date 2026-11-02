#!/bin/sh
# Dumps Postgres and archives Vault's storage + keys into /backups.
#
#   backup.sh          one backup now
#   backup.sh --loop   one backup every BACKUP_INTERVAL seconds (the service)
#
# Old files past BACKUP_KEEP_DAYS are deleted. On success, /backups/last_success
# holds the timestamp the backend's /health reports.

set -eu

DIR=/backups
INTERVAL="${BACKUP_INTERVAL:-86400}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-7}"
export PGPASSWORD="$POSTGRES_PASSWORD"

backup_once() {
    stamp="$(date -u +%Y-%m-%dT%H%M%SZ)"
    mkdir -p "$DIR"

    pg_dump -h postgres -U "$POSTGRES_USER" -Fc "$POSTGRES_DB" > "$DIR/db-$stamp.dump.tmp"
    mv "$DIR/db-$stamp.dump.tmp" "$DIR/db-$stamp.dump"

    # Vault's data is useless without the unseal key, so both go together.
    tar -czf "$DIR/vault-$stamp.tar.gz" -C / vault/file vault/keys

    find "$DIR" -name 'db-*.dump' -mtime +"$KEEP_DAYS" -delete
    find "$DIR" -name 'vault-*.tar.gz' -mtime +"$KEEP_DAYS" -delete

    date -u +%Y-%m-%dT%H:%M:%SZ > "$DIR/last_success"
    echo "Backup done: db-$stamp.dump, vault-$stamp.tar.gz"
}

if [ "${1:-}" = "--loop" ]; then
    until pg_isready -h postgres -U "$POSTGRES_USER" >/dev/null 2>&1; do sleep 2; done
    while true; do
        backup_once || echo "Backup FAILED" >&2
        sleep "$INTERVAL"
    done
else
    backup_once
fi
