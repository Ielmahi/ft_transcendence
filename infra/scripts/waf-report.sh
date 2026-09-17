#!/usr/bin/env sh
# What the WAF would have blocked. Run weekly while in DetectionOnly.
# Each line is either a real attack, or a false positive needing a scoped
# exclusion in infra/modsecurity/exclusions.conf.
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
C="docker compose --project-directory $ROOT"
SINCE="${1:-168h}"

LOG=$(mktemp)
$C logs --since "$SINCE" nginx 2>/dev/null | grep '"transaction"' > "$LOG" || true

echo "=== ModSecurity report, last $SINCE ==="
echo "flagged requests: $(wc -l < "$LOG" | tr -d ' ')"
echo

echo "--- rules fired, most frequent first ---"
grep -oE '"ruleId":"[0-9]+","file":"[^"]*/([A-Z-]*[0-9]+[^"]*)"' "$LOG" 2>/dev/null \
  | grep -oE '"ruleId":"[0-9]+"' | sort | uniq -c | sort -rn | head -20 \
  || echo "none"
echo

echo "--- what they were ---"
grep -oE '"message":"[^"]+"' "$LOG" | sed 's/"message":"//; s/"$//' \
  | grep -v "Anomaly Score" | sort | uniq -c | sort -rn | head -15 || echo "none"
echo

echo "--- paths involved ---"
grep -oE '"uri":"[^"]+"' "$LOG" | sed 's/"uri":"//; s/"$//' \
  | cut -d'?' -f1 | sort | uniq -c | sort -rn | head -15 || echo "none"
echo

echo "--- anything actually blocked? (should be 0 in DetectionOnly) ---"
echo "interrupted: $(grep -c '"is_interrupted":true' "$LOG" || echo 0)"
rm -f "$LOG"

echo
echo "Real attacks here are fine - leave them. False positives need a scoped"
echo "exclusion. Do not flip to blocking until every line above is explained."
