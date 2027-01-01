#!/usr/bin/env bash
# Restore into an isolated scratch database and remove only that database.
set -euo pipefail
umask 077
mode=${DOBIVKA_MODE:-beta}
[[ "$mode" == beta || "$mode" == public ]] || exit 2
dc=(docker compose -f compose.yaml -f "compose.$mode.yaml" exec -T db)
backup=${1:-"$HOME/.dobivka-backups/$(date -u +%Y%m%dT%H%M%SZ).dump"}
if [[ $# == 0 ]]; then
  mkdir -p "$(dirname "$backup")"
  "${dc[@]}" pg_dump -U postgres -Fc dobivka > "$backup.part"
  mv "$backup.part" "$backup"
fi
test -s "$backup"
scratch="restore_$(openssl rand -hex 8)"
"${dc[@]}" createdb -U postgres "$scratch"
trap '"${dc[@]}" dropdb -U postgres "$scratch"' EXIT
"${dc[@]}" pg_restore --exit-on-error --no-owner -U postgres -d "$scratch" < "$backup"
test "$("${dc[@]}" psql -XAt -U postgres -d "$scratch" -c "SELECT count(*) FROM editorial WHERE id=1 AND jsonb_typeof(body::jsonb->'games')='array'")" = 1
"${dc[@]}" psql -X -v ON_ERROR_STOP=1 -U postgres -d "$scratch" -c 'SELECT count(*) FROM feeds; SELECT count(*) FROM reports;' >/dev/null
echo "Restore verified · $backup"
