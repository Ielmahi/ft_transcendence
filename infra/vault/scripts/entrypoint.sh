#!/bin/sh
# Starts a persistent Vault server, then on every boot:
#   1. initializes it once (keys saved to /vault/keys, a separate volume)
#   2. unseals it
#   3. enables KV v2 at secret/ and seeds secret/backend once from env
#   4. writes the backend policy + AppRole and hands fresh credentials
#      to the backend through the shared /vault/approle volume
#
# Keeping the unseal key next to Vault is a local-dev convenience. In
# production, store it outside the host (or use auto-unseal).

set -eu

# Volumes may be root-owned, so fix them, then drop to the vault user.
if [ "$(id -u)" = 0 ]; then
    chown -R vault:vault /vault/file /vault/keys /vault/approle
    exec su-exec vault sh "$0" "$@"
fi

export VAULT_ADDR="http://127.0.0.1:8200"
KEYS_FILE=/vault/keys/init.json
APPROLE_DIR=/vault/approle

vault server -config=/etc/vault/config.hcl &
VAULT_PID=$!
# As PID 1 this shell ignores signals unless it handles them.
trap 'kill -TERM "$VAULT_PID"' TERM INT

# vault status: 0 = unsealed, 2 = sealed, 1 = unreachable
until vault status >/dev/null 2>&1 || [ $? -eq 2 ]; do
    echo "Waiting for Vault to start..."
    sleep 1
done

if [ "$(vault status -format=json | jq -r .initialized)" != "true" ]; then
    echo "Initializing Vault..."
    vault operator init -key-shares=1 -key-threshold=1 -format=json > "$KEYS_FILE"
    chmod 600 "$KEYS_FILE"
fi

if [ "$(vault status -format=json | jq -r .sealed)" = "true" ]; then
    echo "Unsealing Vault..."
    vault operator unseal "$(jq -r '.unseal_keys_b64[0]' "$KEYS_FILE")" >/dev/null
fi

VAULT_TOKEN="$(jq -r .root_token "$KEYS_FILE")"
export VAULT_TOKEN

if ! vault secrets list -format=json | jq -e '."secret/"' >/dev/null; then
    vault secrets enable -path=secret kv-v2
fi

# Seed only on first run, so secrets changed in Vault later are kept.
if ! vault kv get secret/backend >/dev/null 2>&1; then
    echo "Seeding secret/backend..."
    vault kv put secret/backend \
        DATABASE_URL="$DATABASE_URL" \
        JWT_ACCESS_SECRET="$JWT_ACCESS_SECRET" \
        JWT_REFRESH_SECRET="$JWT_REFRESH_SECRET" \
        GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID:-}" \
        GOOGLE_CLIENT_SECRET="${GOOGLE_CLIENT_SECRET:-}" >/dev/null
fi

vault policy write backend /etc/vault/policies/backend.hcl >/dev/null

if ! vault auth list -format=json | jq -e '."approle/"' >/dev/null; then
    vault auth enable approle
fi
vault write auth/approle/role/backend \
    token_policies=backend token_ttl=1h token_max_ttl=4h \
    secret_id_ttl=0 secret_id_num_uses=0 >/dev/null

mkdir -p "$APPROLE_DIR"
vault read -field=role_id auth/approle/role/backend/role-id > "$APPROLE_DIR/role_id"
vault write -f -field=secret_id auth/approle/role/backend/secret-id > "$APPROLE_DIR/secret_id"
chmod 644 "$APPROLE_DIR/role_id" "$APPROLE_DIR/secret_id"

unset VAULT_TOKEN
touch /tmp/ready
echo "Vault is ready."

# The first wait is interrupted by the signal; the second waits for Vault to exit.
wait "$VAULT_PID" || wait "$VAULT_PID"
