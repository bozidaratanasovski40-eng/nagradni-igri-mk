#!/bin/bash
set -euo pipefail
: "${APPLE_TEAM:?}" "${BUILD_NUMBER:?}"
[[ "$BUILD_NUMBER" =~ ^[1-9][0-9]*$ ]]
args=()
if [[ -n "${ONESIGNAL_APP_ID:-}" ]]; then
  export ONESIGNAL_DISABLE_LOCATION=true
  bash release/push.sh ios
  printf '%s\n' '<plist version="1.0"><dict><key>aps-environment</key><string>production</string></dict></plist>' >ios/App/App/Push.entitlements
  args+=("CODE_SIGN_ENTITLEMENTS=App/Push.entitlements")
else
  npm run ios
fi
mkdir -p build
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath build/Dobivka.xcarchive -allowProvisioningUpdates DEVELOPMENT_TEAM="$APPLE_TEAM" CURRENT_PROJECT_VERSION="$BUILD_NUMBER" "${args[@]}" archive
cat >build/export.plist <<PLIST
<plist version="1.0"><dict><key>method</key><string>app-store-connect</string><key>teamID</key><string>$APPLE_TEAM</string><key>destination</key><string>export</string></dict></plist>
PLIST
xcodebuild -exportArchive -archivePath build/Dobivka.xcarchive -exportOptionsPlist build/export.plist -exportPath build/ipa -allowProvisioningUpdates
