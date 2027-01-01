# Добивка · Наградни игри

Bozhidar Atanasovski · bozidar.atanasovski@hotmail.com · mk.dobivka.app

## Краток опис

Најдете наградни игри, проверете рокови и зачувајте ги омилените објави.

## Опис

Пребарајте наградни игри во Северна Македонија по бренд или награда, на кирилица и латиница. Проверете ги условите на организаторот, издвојте ги активните игри или погледнете ги објавите за добитници. Објавите за добитници се наоѓаат во „Завршени“. Зачуваните објави остануваат на вашиот уред.

Во Лото (18+) можете да ги прегледате извлекувањата за Лото и Џокер и двете страни на грепките. Добивка е независен информативен преглед. Не организира игри, не продава лозови и не прима уплати. Проверете ги официјалните правила и резултати кај организаторот.

## Before submission

- Confirm reuse rights for logos, ticket artwork and feeds. Check contest rules, external links, age ratings and lottery eligibility separately for each store and territory. Remove ineligible content before uploading.
- Confirm data retention, transfers and applicable notices with the actual hosting and notification providers. Review the drafts, publish support and policy pages at public HTTPS URLs, and complete both store privacy forms against the shipped build.
- Test Android and iPhone builds on real devices. Capture screenshots of search, saved items, details and results. Verify offline reopening, permission denial and unsubscribe before promoting builds.
- Review notes for store staff. No login or payment. Use the settings button for policies. Search “Рамстор” for archived results. Open Лото and select a ticket to inspect both sides.

## Build from a clean checkout

Run npm ci and node release/check.mjs. Use a fresh checkout per build. No script uploads a binary.
For Android set KEYSTORE to an absolute upload keystore path, KEY_ALIAS, STORE_PASSWORD, KEY_PASSWORD and a monotonically increasing BUILD_NUMBER in a secure environment. Run bash release/android.sh with JDK 21 and Android SDK. Retain the keystore securely outside this repository. Output is android/app/build/outputs/bundle/release/Dobivka.aab.
For iOS sign in to Xcode with a team that owns the identifier, set APPLE_TEAM and BUILD_NUMBER, and run bash release/ios.sh on macOS. Inspect build/ipa before TestFlight.

For optional native alerts configure a dedicated OneSignal project with FCM and APNs and enable Push Notifications on the Apple identifier. Set ONESIGNAL_APP_ID in the build environment and as a GitHub Actions variable. Store the app API key only as the Actions secret ONESIGNAL_KEY. Use a test project first. Only new currently active reviewed campaigns added to campaigns.json on main trigger delivery. Raw leads, lottery draws and future starts are excluded. Default debug builds and the website do not subscribe.

## Optional static hosting

Build with docker build -t dobivka -f release/Dockerfile . from the repository root. Test privately with docker run --rm -p 127.0.0.1:8080:8080 dobivka. After release approval use HTTPS at the ingress and rebuild on public asset changes. Verify the deployed same-origin feeds. For the rewards-only Google Play build follow BETA.md.

## Android launch check

Use the Mobile builds workflow with FEED_URL set to the public HTTPS origin, ending with a slash. The Play client reads /play/campaigns.json and /play/discoveries.json. Set ONESIGNAL_APP_ID for the optional native plugin. Configure the matching provider credentials in the server environment separately. Check active and finished cards, device opt-in, actual delivery, and opt-out. Verify every external link and image before submission. The automated filter is only a first pass. Exclude lottery screenshots and descriptions from the Android listing. Use /support.html and /privacy.html on the public host after reviewing them for the actual providers and retention periods.
