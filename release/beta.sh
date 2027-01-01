#!/usr/bin/env bash
# From repository root. This script never enables public access.
set -euo pipefail
umask 077
domain=${1:?Pass the DNS hostname without https://}
[[ "$domain" =~ ^([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$ ]] || exit 2
docker compose version
private="$HOME/.dobivka-beta/$domain"
mkdir -p "$private"
if [[ ! -e .env ]]; then
  [[ ! -e "$private/server.env" ]] || { echo "Restore .env from $private/server.env"; exit 1; }
  password=$(openssl rand -hex 18)
  hash=$(printf '%s\n' "$password" | docker run --rm -i caddy:2-alpine caddy hash-password)
  [[ "$hash" == '$2'* ]]
  printf '%s\n' "$password" > "$private/tester"
  {
    echo "DOMAIN=$domain"
    echo "PREVIEW_HASH='$hash'"
    echo "DB_PASS=$(openssl rand -hex 32)"
    echo "ADMIN_TOKEN=$(openssl rand -hex 32)"
    echo "ADMIN_TOTP_SECRET=$(openssl rand 20 | base32)"
  } > "$private/server.env"
  cp "$private/server.env" .env
fi
grep -Fxq "DOMAIN=$domain" .env || { echo "Existing .env belongs to another installation"; exit 1; }
dc=(docker compose -f compose.yaml -f compose.beta.yaml)
"${dc[@]}" config --quiet
"${dc[@]}" run --rm --no-deps edge caddy validate --config /etc/caddy/Caddyfile
"${dc[@]}" up --build -d --wait --wait-timeout 180
curl -fsS --retry 10 --retry-all-errors http://127.0.0.1:8080/api/config >/dev/null
code=$(curl --retry 8 --retry-delay 4 --retry-all-errors -sS -o /dev/null -w '%{http_code}' "https://$domain/campaigns.json")
[[ "$code" == 401 ]] || { echo "Private gate failed ($code)"; exit 1; }
printf 'user = "tester:%s"\n' "$(cat "$private/tester")" | curl --config - -fsS "https://$domain/campaigns.json" >/dev/null
echo "Private preview https://$domain · tester credential in $private/tester"
printf 'user = "tester:%s"\n' "$(cat "$private/tester")" | curl --config - -fsS "https://$domain/admin.html" >/dev/null
status=$(printf 'user = "tester:%s"\n' "$(cat "$private/tester")" | curl --config - -sS -H 'X-Editor: phone' -o /dev/null -w '%{http_code}' "https://$domain/api/editor/state")
[[ "$status" == 401 ]] || { echo "Editor access check failed ($status)"; exit 1; }
echo "Phone editor https://$domain/admin.html · configure owner key and authenticator using release/BETA.md"
