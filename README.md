# Добивка
Macedonian mobile-first progressive web app for discovering prize promotions. Built with plain JavaScript, CSS and a reviewed JSON feed. Python 3 runs the source monitor. No API keys or dependency installation required.

## Run
From the repository root, run `python3 -m http.server 8080 --directory public` and open http://localhost:8080. Deploy the contents of public/ to an HTTPS static host to install the app on a phone. Use Add to Home Screen in the mobile browser. After one online visit and service worker installation, the cached feed can be browsed offline.

## Editorial workflow
The daily GitHub Actions workflow runs at 05:17 UTC after it is on the default branch and Actions is enabled. Run it manually from Actions or run `python3 scripts/discover.py` locally. Download review-candidates from the workflow run. Each source has candidate links or a fetch error. Coverage is limited to the configured watchlist. Changes to terms and generic link titles can require manual inspection.

Confirm dates, territory, entry conditions and prizes on the official organizer page. Add or amend an entry in public/campaigns.json, keeping a stable ID, source URL and verification date. Deploy the revised public directory. Reviewed games have confirmed entry dates. Unverified search hits appear separately in Сите објави. End dates are inclusive in Europe/Skopje. This first version supports day-level deadlines. Restrict the feed to promotions whose entry period can be accurately represented by a calendar date.

Saved games use device-local storage. Sample records come from the first-party pages linked in each entry. Store distribution, push reminders and an editor dashboard are future work.

## Android and iPhone (Capacitor 8)
Install Node 22+ and run `npm ci`. Both targets bundle the Macedonian interface, load the last reviewed feed offline, and check the public repository for updated campaign data on launch and resume. Bookmarks stay on that device.

- Android: run `npm run android`, then `npx cap open android`. Use Android Studio with Android SDK 36 and Java 21. Select a device or emulator and press Run.
- iPhone: on a Mac with Xcode 26+, run `npm run ios`, then `npx cap open ios`. Select an iPhone simulator and press Run. For a physical iPhone, select your Apple signing team in Signing & Capabilities and use a bundle identifier available to your team.
- The npm commands generate the Android Studio and Xcode projects on first use, then sync existing projects. Native projects are generated locally from the lockfile and configuration. Put lasting native customizations in the setup script.
- GitHub Actions → Mobile builds produces a debug APK for Android and an unsigned simulator app for macOS. Download the Android artifact and extract the APK to install on a test phone. The simulator artifact runs in an iOS Simulator and requires a separately signed build for a physical iPhone. Store releases require your signing credentials.

Daily discovery also checks Google News RSS in Macedonian, Latin-script Macedonian and Albanian, and a North Macedonia prize-game directory. The RSS queries cover the previous 90 days. News and directory links are leads. Check each organizer's rules before adding the campaign to public/campaigns.json. The workflow records individual source failures and retains successful results from the same run.

## Brand discovery
Edit public/brands.json to maintain publisher URLs and Macedonian and Latin names. The daily workflow reads publisher sites and their same-host RSS/Atom feeds, Google News and public social-index searches. Every run searches all brand names and aliases via Google News and runs Facebook and Instagram site queries per brand via Bing RSS. Add the optional GitHub Actions secret SERPER_API_KEY for full Google web search and site-restricted Facebook/Instagram queries (one query per brand plus seven general queries per run). Without it, the other sources continue. Private profiles and stories are outside coverage.

Open organizers.json in the review-candidates artifact to inspect possible new organizers and previous campaign URLs. A source host may be a publisher. Verify the organizer and its Macedonian website before adding a unique entry to public/brands.json. A push to main starts discovery and enrolls approved entries in future daily runs.

Candidate records retain the source links, latest sighting, and page-check result. The review-candidates artifact includes date-checks.json: the stored deadline is compared with text from the official page, with an excerpt when available. PDFs, missing dates and unavailable pages need editorial review. Different dates in a post can describe a draw or announcement; a text match alone does not establish eligibility.

## Entry periods and sections
The crawler checks article headings and body text, labelled start/end fields, explicit campaign rounds, and same-publisher links to text-based PDF rules. Install Poppler (pdftotext) for local PDF parsing. Each extracted deadline includes its source and a short excerpt. Missing years are inferred only from an explicit range end. Conflicting periods, unreadable pages and image-only documents can remain unresolved.

The app separates active games, finished games, winner posts and unresolved deadlines. Saved items retain their original status. Upcoming periods and entries with only a future closing date have their own filters when populated. Status uses Skopje time and honors stated end times to the minute.
