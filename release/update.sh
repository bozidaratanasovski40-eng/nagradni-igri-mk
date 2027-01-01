#!/usr/bin/env bash
# Unattended updates are restricted to generated content from origin/main.
set -euo pipefail
umask 077
cd "$(git rev-parse --show-toplevel)"
exec 9>.git/dobivka.lock
flock -n 9 || exit 1
git diff --quiet && git diff --cached --quiet || exit 1
git fetch origin main
git merge-base --is-ancestor HEAD FETCH_HEAD
[[ $(git rev-parse HEAD) != $(git rev-parse FETCH_HEAD) ]] || exit 0
if git diff --name-only HEAD FETCH_HEAD | grep -Ev '^(public/([a-z]+\.json|(covers|thumbs)/[a-z0-9_-]+\.webp)|admin/(stats|coverage|pending)\.json)$'; then
  echo 'Review code changes and redeploy manually'
  exit 1
fi
mode=${DOBIVKA_MODE:-beta}
[[ "$mode" == beta || "$mode" == public ]] || exit 2
dc=(docker compose -f compose.yaml -f "compose.$mode.yaml")
backup="$HOME/.dobivka-backups"
mkdir -p "$backup"
"${dc[@]}" exec -T db pg_dump -U postgres -Fc dobivka > "$backup/$(date -u +%Y%m%dT%H%M%S).dump"
git merge --ff-only FETCH_HEAD
"${dc[@]}" up --build -d --wait --wait-timeout 180
curl -fsS --retry 5 --retry-all-errors http://127.0.0.1:8080/api/config >/dev/null
