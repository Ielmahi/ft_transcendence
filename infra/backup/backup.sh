#!/bin/sh
# Dumps Postgres and archives Vault's storage + keys and the uploads into /backups.
#
#   backup.sh          one backup now
#   backup.sh --loop   one backup every BACKUP_INTERVAL seconds (the service)
#
# Old files past BACKUP_KEEP_DAYS are deleted. On success, /backup-status/last_success
# holds the timestamp the backend's /health reports. The backend mounts only that
# directory, because the Vault archives contain the root token.

set -eu

DIR=/backups
STATUS_DIR=/backup-status
INTERVAL="${BACKUP_INTERVAL:-86400}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-7}"
export PGPASSWORD="$POSTGRES_PASSWORD"

# Every step checks for failure itself: `backup_once || ...` below turns off set -e
# inside the function, so without these a failed dump would count as a success.
backup_once() {
    stamp="$(date -u +%Y-%m-%dT%H%M%SZ)"
    mkdir -p "$DIR" || return 1
    chmod 700 "$DIR" || return 1

    pg_dump -h postgres -U "$POSTGRES_USER" -Fc "$POSTGRES_DB" > "$DIR/db-$stamp.dump.tmp" \
        || { rm -f "$DIR/db-$stamp.dump.tmp"; return 1; }
    mv "$DIR/db-$stamp.dump.tmp" "$DIR/db-$stamp.dump" || return 1

    # Vault's data is useless without the unseal key, so both go together.
    tar -czf "$DIR/vault-$stamp.tar.gz" -C / vault/file vault/keys || return 1
    tar -czf "$DIR/uploads-$stamp.tar.gz" -C / uploads || return 1

    find "$DIR" \( -name 'db-*.dump' -o -name 'vault-*.tar.gz' -o -name 'uploads-*.tar.gz' \) \
        -mtime +"$KEEP_DAYS" -delete

    date -u +%Y-%m-%dT%H:%M:%SZ > "$STATUS_DIR/last_success" || return 1
    echo "Backup done: db-$stamp.dump, vault-$stamp.tar.gz, uploads-$stamp.tar.gz"
}

if [ "${1:-}" = "--loop" ]; then
    # As PID 1 this shell ignores signals unless it handles them.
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
