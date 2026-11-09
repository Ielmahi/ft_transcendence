#!/bin/sh

set -eu

DIR=/backups
STATUS_DIR=/backup-status
INTERVAL="${BACKUP_INTERVAL:-86400}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-7}"
export PGPASSWORD="$POSTGRES_PASSWORD"

backup_once() {
    stamp="$(date -u +%Y-%m-%dT%H%M%SZ)"
    mkdir -p "$DIR" || return 1
    chmod 700 "$DIR" || return 1

    pg_dump -h postgres -U "$POSTGRES_USER" -Fc "$POSTGRES_DB" > "$DIR/db-$stamp.dump.tmp" \
        || { rm -f "$DIR/db-$stamp.dump.tmp"; return 1; }
    mv "$DIR/db-$stamp.dump.tmp" "$DIR/db-$stamp.dump" || return 1

    tar -czf "$DIR/vault-$stamp.tar.gz" -C / vault/file vault/keys || return 1
    tar -czf "$DIR/uploads-$stamp.tar.gz" -C / uploads || return 1

    find "$DIR" \( -name 'db-*.dump' -o -name 'vault-*.tar.gz' -o -name 'uploads-*.tar.gz' \) \
        -mtime +"$KEEP_DAYS" -delete

    date -u +%Y-%m-%dT%H:%M:%SZ > "$STATUS_DIR/last_success" || return 1
    echo "Backup done: db-$stamp.dump, vault-$stamp.tar.gz, uploads-$stamp.tar.gz"
}

if [ "${1:-}" = "--loop" ]; then
    trap 'exit 0' TERM INT
    until pg_isready -h postgres -U "$POSTGRES_USER" >/dev/null 2>&1; do sleep 2; done
    while true; do
        backup_once || echo "Backup FAILED" >&2
        sleep "$INTERVAL" &
        wait $!
    done
else
    backup_once
fi
