#!/usr/bin/env sh
# Self-signed certificate for local development. Required even in dev,
# because the refresh cookie is Secure.
set -e
DIR="$(dirname "$0")/../certs"
mkdir -p "$DIR"

if [ -f "$DIR/privkey.pem" ]; then
  echo "certs already exist - delete infra/certs to regenerate"
  exit 0
fi

openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout "$DIR/privkey.pem" \
  -out    "$DIR/fullchain.pem" \
  -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"

echo "certs written to infra/certs"
echo "the browser will warn on first visit - that is expected for self-signed"
