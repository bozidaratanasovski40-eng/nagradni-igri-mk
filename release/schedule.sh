#!/usr/bin/env bash
# Install once as the deployment user. Preserve unrelated crontab entries.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
root=$(pwd -P)
mode=${DOBIVKA_MODE:-beta}
[[ "$mode" == beta || "$mode" == public ]] || exit 2
[[ "$root" =~ ^/[a-zA-Z0-9._/-]+$ ]] || exit 2
command -v crontab >/dev/null
test -s .env
bash release/monitor.sh
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
if ! LC_ALL=C crontab -l >"$work/current" 2>"$work/error"; then
  grep -q 'no crontab for' "$work/error" || { cat "$work/error" >&2; exit 1; }
fi
sed '/# dobivka-managed$/d' "$work/current" >"$work/new"
cat >>"$work/new" <<JOBS
27 * * * * cd $root && DOBIVKA_MODE=$mode bash release/update.sh >> "\$HOME/dobivka-update.log" # dobivka-managed
*/10 * * * * cd $root && DOBIVKA_MODE=$mode bash release/monitor.sh >/dev/null # dobivka-managed
13 3 * * * cd $root && DOBIVKA_MODE=$mode bash release/restore-check.sh >> "\$HOME/dobivka-backups.log" # dobivka-managed
JOBS
crontab "$work/new"
