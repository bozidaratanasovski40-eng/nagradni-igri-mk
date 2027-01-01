#!/bin/bash
set -euo pipefail
verifier="$PWD/release/VerifyBundle.java"
: "${KEYSTORE:?Absolute upload keystore path}" "${KEY_ALIAS:?}" "${STORE_PASSWORD:?}" "${KEY_PASSWORD:?}" "${BUILD_NUMBER:?}"
[[ -f "$KEYSTORE" && "$BUILD_NUMBER" =~ ^[1-9][0-9]*$ ]]
if [[ -n "${ONESIGNAL_APP_ID:-}" ]]; then
  export ONESIGNAL_DISABLE_LOCATION=true
  bash release/push.sh android
else
  npm run android
fi
: "${FEED_URL:?Set connected HTTPS origin}"
node release/play.mjs
cd android
sed -i.bak -E "s/versionCode [0-9]+/versionCode $BUILD_NUMBER/" app/build.gradle
bash gradlew --no-daemon bundleRelease
cd app/build/outputs/bundle/release
jarsigner -keystore "$KEYSTORE" -storepass:env STORE_PASSWORD -keypass:env KEY_PASSWORD -signedjar Dobivka.aab app-release.aab "$KEY_ALIAS"
jarsigner -verify Dobivka.aab
cert=$(mktemp)
trap 'rm -f "$cert"' EXIT
keytool -exportcert -keystore "$KEYSTORE" -storepass:env STORE_PASSWORD -alias "$KEY_ALIAS" > "$cert"
java "$verifier" Dobivka.aab "$cert"
