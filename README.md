# Добивка
Macedonian mobile-first progressive web app for discovering prize promotions. Built with plain JavaScript, CSS and a reviewed JSON feed. Python 3 runs the source monitor. No API keys or dependency installation required.

## Run
From the repository root, run `python3 -m http.server 8080 --directory public` and open http://localhost:8080. Deploy the contents of public/ to an HTTPS static host to install the app on a phone. Use Add to Home Screen in the mobile browser. After one online visit and service worker installation, the cached feed can be browsed offline.

## Editorial workflow
The daily GitHub Actions workflow runs at 05:17 UTC after it is on the default branch and Actions is enabled. Run it manually from Actions or run `python3 scripts/discover.py` locally. Download review-candidates from the workflow run. Each source has candidate links or a fetch error. Coverage is limited to the configured watchlist. Changes to terms and generic link titles can require manual inspection.

Confirm dates, territory, entry conditions and prizes on the official organizer page. Add or amend an entry in public/campaigns.json, keeping a stable ID, source URL and verification date. Deploy the revised public directory. Publications are human-reviewed; discovery does not publish search hits. End dates are inclusive in Europe/Skopje. This first version supports day-level deadlines. Restrict the feed to promotions whose entry period can be accurately represented by a calendar date.

Saved games use device-local storage. Sample records come from the first-party pages linked in each entry. Store distribution, push reminders and an editor dashboard are future work.
