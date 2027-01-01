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

## Private editor in WSL

Use Node 22+ from the project root. Run `npm run admin` for a no-write sandbox or `npm run admin:publish` for the editor connected to main. Open the private 127.0.0.1 link printed in the terminal, including its fragment. Keep the link private. Stop the server with Ctrl+C. Never expose this port to the internet. Admin files stay outside public and the mobile bundle.

Live mode uses a temporary clone, your Git author configuration and the HTTPS credentials available to Git in WSL. Start a fresh session to load new crawler commits. Drafts live in the browser tab until published. Undo works before publishing. Publishing validates and pushes one commit to main. If main advances, Git rejects the push. Copy any draft edits before restarting.

Review contains raw discoveries, including those currently displayed as unreviewed in the app. Approval requires a source, dates, brand, prize and participation details. Merge keeps the selected reviewed campaign and suppresses the other URL. Reject also suppresses that URL on future crawls. Decisions and crawler summaries are tracked in the repository. Do not put sensitive data in them. Pausing a company skips its targeted searches. Shared websites and general searches can still find it.

Crawler shows the last 30 recorded days after successful publication. Failed hosts are distinct domains with request errors. A failed workflow that never publishes needs checking in Actions. Existing listings have no inferred discovery date.

Notify requires ONESIGNAL_APP_ID and ONESIGNAL_KEY in the local process environment and a configured native client. Never commit keys. Manual alerts go to all subscribers after confirmation. Check automatic alerts before sending manually to avoid duplicates.

## Discovery reliability

The scheduled runner uses up to three attempts for transient GET failures, with exponential delay and jitter. Requests respect Retry-After, deferring long waits to later runs. The paid search POST is never retried. Empty publisher results trigger same-host feed and sitemap checks. Google News errors trigger a Bing RSS query. The original error stays in review.json.

For optional local rendering install Playwright and Chromium, then set RENDER_JS=1. At most 32 pages per run are rendered, with eight slots reserved for details. Chromium receives the downloaded page and can request same-origin scripts and data permitted by robots.txt. Cross-origin widgets, login-only posts and complex interactions can still be missed. The crawler uses static HTML when rendering fails. Image OCR tries normalized and high-contrast variants. PDF text extraction is followed by bounded OCR for missing or broken text layers on the first six pages.

The editor ranks campaign leads using evidence points, not probability of authenticity. The breakdown covers the publisher host, promotion text, dates, provenance, prize, instructions and multiple referring hosts. Failed verification and image dates reduce the score. Winner notices are unscored. Nothing is auto-approved based on score.

The Crawler tab shows failed hosts and fallback counts. A host with all checks failing on three consecutive calendar days triggers a dashboard warning and a failed final GitHub Actions step after publishing. Earlier reports only record any failure per host. GitHub notification delivery depends on your Actions preferences. This does not send subscriber alerts.

## Expanded monitoring and editorial review

The roster has 200 brand entries. See the [publisher directory](admin/PUBLISHERS.md) and [coverage report](admin/coverage.json). Blank websites use general searches only. An indexOnly flag keeps a domain out of direct crawls and enables domain-restricted search. Alternates may be local partners or news publishers. The Companies tab separates reachable primary pages from alternative sources, indexed searches and failures. Index coverage can return zero candidates. All enabled entries have Google News and indexed social queries. Optional metered search is limited to the original website-backed tier and general queries. No account login or private content is used. Failed direct pages can fall back to domain-restricted public index results. The Crawler tab retains the original errors.

Publisher profiles recognize specific links and participation wording for Tikveš, Pivara Skopje, Ramstore, Stopanska banka, Evropa and Vero. The feed preserves raw listings and adds extracted prize descriptions, quantities and MKD amounts when present. Amounts are values quoted in the text. Do not multiply them without verifying the source. Unambiguous matches can point to another campaign via duplicateOf or relatedTo. Winner posts stay in Winners. Check the proposed relationships in the Review tab.

Optional AI review runs locally. Extract review.json from the latest review-candidates artifact in the project root. With a local Ollama instance and a downloaded local model, run
    DOBIVKA_LOCAL_MODEL=your-local-model python3 scripts/review_ai.py
Use a local-only model and disable cloud inference. The script queries only loopback, processes at most ten new or changed unresolved excerpts per invocation and retains only verbatim evidence in ignored review-suggestions.json. Refresh the editor to see suggestions. It never publishes AI output.

### Review before publication
For direct mobile publishing use the [connected phone editor](release/BETA.md#phone-publishing). The steps below are for the separate local Git editor.

New URLs wait in admin/pending.json. Run `npm run admin:publish` with authenticated Git access in WSL and open the one-time loopback URL printed in that terminal. The Review tab shows pending items first. Edit dates to promote a campaign (Skopje dates inclusive), use Finished for closed posts without dates, Winners for announcements or Reject for unrelated pages. Save draft stages changes. Publish to GitHub updates main. Refresh any separately hosted static build after publication.

An owner-only snapshot built with admin/preview.py is for draft export only. Download changes before closing the page, then use Import draft in the local editor. Check for conflicts before publishing. Never include the snapshot in public, mobile builds or shared hosting.
