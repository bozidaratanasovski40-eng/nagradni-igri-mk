#!/usr/bin/env bash
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export PASS=$(openssl rand -hex 24)
opts=(-keystore "$work/key.p12" -storepass:env PASS)
for alias in test other; do
  keytool -genkeypair "${opts[@]}" -alias "$alias" -keyalg RSA -dname CN=CI -validity 3
  keytool -exportcert "${opts[@]}" -alias "$alias" > "$work/$alias.pem"
done
jarsigner "${opts[@]}" -signedjar "$work/check.aab" "$1" test
java release/VerifyBundle.java "$work/check.aab" "$work/test.pem"
if java release/VerifyBundle.java "$1" "$work/test.pem"; then exit 1; fi
if java release/VerifyBundle.java "$work/check.aab" "$work/other.pem"; then exit 1; fi
