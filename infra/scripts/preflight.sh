#!/usr/bin/env sh
# Checks prerequisites before starting the stack, so a missing one reports
# itself with the command that fixes it.
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
fail=0
say() { printf '  %s\n' "$1"; }
fix() { printf '     %s\n' "$1"; }

# --- docker ---
if ! command -v docker >/dev/null 2>&1; then
  say "Docker is not installed."
  case "$(uname)" in
    Darwin) fix "brew install --cask docker" ;;
    *)      fix "sudo apt install docker.io docker-compose-v2" ;;
  esac
  fail=1
elif ! docker info >/dev/null 2>&1; then
  say "Docker is installed but not running."
  case "$(uname)" in
    Darwin) fix "open -a Docker           then wait for the whale icon" ;;
    *)      fix "systemctl --user start docker    (rootless)"
            fix "sudo systemctl start docker      (system daemon)" ;;
  esac
  fail=1
fi

# --- configuration ---
if [ ! -f "$ROOT/.env" ]; then
  say ".env is missing."
  fix "cp .env.example .env"
  fail=1
fi

if [ ! -f "$ROOT/infra/certs/privkey.pem" ]; then
  say "TLS certificate is missing."
  fix "sh infra/scripts/certs.sh"
  fail=1
fi

[ "$fail" = "1" ] && exit 1

# --- images ---
# Building requires the registry. If the base images are absent and the
# registry is unreachable, say so rather than failing inside the build.
missing=0
for img in node:22-alpine postgres:16-alpine hashicorp/vault:1.17 owasp/modsecurity-crs:4.25-nginx-alpine-lts; do
  docker image inspect "$img" >/dev/null 2>&1 || missing=1
done

if [ "$missing" = "1" ] && ! docker pull -q hello-world >/dev/null 2>&1; then
  say "Base images are not downloaded and the registry is unreachable."
  fix "Connect to a network once, then run: npm run rebuild"
  fix "Everything works offline afterwards."
  exit 1
fi

exit 0
