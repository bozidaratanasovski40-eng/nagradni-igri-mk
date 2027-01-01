#!/usr/bin/env bash
set -euo pipefail
umask 077
input=${1:?Supply the unsigned app-release.aab from Mobile builds}
[[ -s "$input" && "$input" == *.aab ]] || exit 1
dir="$HOME/.dobivka"
mkdir -p "$dir"
key="$dir/upload.p12"
if [[ ! -e "$key" ]]; then
  [[ "${2:-}" == --create ]] || { echo 'Restore the existing key or use --create for the first upload only.'; exit 1; }
  keytool -genkeypair -keystore "$key" -storetype PKCS12 -alias upload -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Bozhidar Atanasovski, C=MK'
fi
out="${input%.aab}-signed.aab"
[[ ! -e "$out" ]] || { echo 'Output exists'; exit 1; }
jarsigner -keystore "$key" -signedjar "$out" "$input" upload
jarsigner -verify "$out"
keytool -exportcert -rfc -keystore "$key" -alias upload -file "$dir/upload.pem"
java "$(dirname "$0")/VerifyBundle.java" "$out" "$dir/upload.pem"
echo "Back up $key and its password separately. Upload $out."
