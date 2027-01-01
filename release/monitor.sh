#!/usr/bin/env bash
# Run on the VPS. Report failure via cron and the host journal.
set -euo pipefail
cd "$(dirname "$0")/.."
mode=${DOBIVKA_MODE:-beta}
[[ "$mode" == beta || "$mode" == public ]] || exit 2
fail() {
  logger -t dobivka -p user.err -- "$1" || true
  echo "$1" >&2
  exit 1
}
curl -fsS --max-time 8 --retry 2 http://127.0.0.1:8080/healthz >/dev/null || fail "Database or API unavailable"
domain=$(sed -n 's/^DOMAIN=//p' .env)
[[ "$domain" =~ ^[A-Za-z0-9.-]+$ ]] || fail "Invalid domain"
status=$(curl -sS --max-time 10 --retry 2 -o /dev/null -w '%{http_code}' "https://$domain/healthz") || fail "HTTPS unavailable"
if [[ "$mode" == beta ]]; then
  [[ "$status" == 401 ]] || fail "Private gate failed"
else
  [[ "$status" == 200 ]] || fail "Public site unavailable"
fi
docker compose -f compose.yaml -f "compose.$mode.yaml" exec -T api node --input-type=module -e '
 import {readFileSync} from "node:fs";
 const latest=JSON.parse(readFileSync("admin/stats.json"))[0];
 if(!(Date.now()-Date.parse(latest.date)<60*3600000)) process.exit(1);
' || fail "Discovery data stale or unavailable"
echo 'Dobivka health checks passed'
