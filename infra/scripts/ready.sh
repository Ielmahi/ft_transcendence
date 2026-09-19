#!/usr/bin/env sh
# Waits for the stack to answer, then prints where it is and what is running.
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HTTPS_PORT=$(docker compose --project-directory "$ROOT" port nginx 443 2>/dev/null | head -n 1 | sed 's/.*://')
URL="https://localhost"
[ -n "$HTTPS_PORT" ] && [ "$HTTPS_PORT" != "443" ] && URL="$URL:$HTTPS_PORT"
B=$(printf '\033[1m'); D=$(printf '\033[2m'); G=$(printf '\033[32m')
Y=$(printf '\033[33m'); R=$(printf '\033[31m'); N=$(printf '\033[0m')

printf '\n  starting'
i=0
while [ $i -lt 60 ]; do
  code=$(curl -sk -o /dev/null -w '%{http_code}' "$URL/health" 2>/dev/null)
  [ "$code" = "200" ] && break
  printf '.'; sleep 2; i=$((i+1))
done
printf '\n\n'

if [ "$code" != "200" ]; then
  printf "  ${R}the stack did not come up${N}\n\n"
  printf "  see what failed:   ${B}npm run logs${N}\n\n"
  exit 1
fi

health=$(curl -sk "$URL/health")
db=$(echo "$health"    | sed -n 's/.*"db":"\([a-z]*\)".*/\1/p')
vault=$(echo "$health" | sed -n 's/.*"vault":"\([a-z]*\)".*/\1/p')
stub=$(curl -sk -D- -o /dev/null "$URL/api/v1/trades" 2>/dev/null | grep -ci 'x-dev-stub')

printf "  ${B}${G}%s${N}\n" "$URL"
printf "  ${D}the certificate warning is expected - click through${N}\n\n"

printf "  ${B}running${N}\n"
docker compose --project-directory "$ROOT" ps --format '    {{.Service}}\t{{.Status}}' 2>/dev/null \
  | sed 's/  */ /2' | awk -F'\t' '{printf "    %-10s %s\n", $1, $2}' 2>/dev/null \
  || docker compose --project-directory "$ROOT" ps --format '    {{.Service}}  {{.Status}}'

printf "\n  ${B}state${N}\n"
printf "    database   %s\n" "$db"
printf "    secrets    %s\n" "$vault"
if [ "$stub" = "1" ]; then
  printf "    endpoints  ${Y}sample data${N} ${D}- until someone implements them${N}\n"
else
  printf "    endpoints  real\n"
fi

printf "\n  ${B}commands${N}\n"
printf "    ${D}npm run logs${N}     follow the output\n"
printf "    ${D}npm run down${N}     stop everything\n"
printf "    ${D}npm run rebuild${N}  after changing a Dockerfile\n\n"
