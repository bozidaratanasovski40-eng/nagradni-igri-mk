#!/bin/bash
set -eu
: "${ONESIGNAL_APP_ID:?Missing public app ID}"
export ONESIGNAL_DISABLE_LOCATION=true
npm install --no-save --package-lock=false @onesignal/capacitor-plugin@1.3.0 esbuild@0.25.12
npx --no-install esbuild release/alerts.js --bundle --format=esm --define:APP_ID="\"$ONESIGNAL_APP_ID\"" --outfile=public/native-alerts.js
# Capacitor scans the manifest, including for plugins installed with --no-save.
backup=$(mktemp)
cp package.json "$backup"
trap 'cp "$backup" package.json; rm -f "$backup"' EXIT
npm pkg set 'dependencies.@onesignal/capacitor-plugin=1.3.0'
npm run "${1:?android or ios}"
