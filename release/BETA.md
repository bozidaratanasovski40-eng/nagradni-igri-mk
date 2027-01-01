# Добивка · private beta

## Server setup

Use a Linux server with Docker Engine, Compose v2, Git, OpenSSL, curl, flock and a read-only GitHub deploy key. A starting size of 2 vCPUs and 4 GB RAM is reasonable for the web/API beta. Discovery runs separately on GitHub Actions. Set the hostname's DNS A record to the server, remove any incorrect AAAA record and open TCP 80/443. Restrict SSH to administrators. Keep port 8080 on loopback.

```bash
git clone git@github.com:bozidaratanasovski40-eng/nagradni-igri-mk.git
cd nagradni-igri-mk
bash release/beta.sh beta.example.com
```

Replace beta.example.com with your hostname. Caddy provisions HTTPS. The script generates local credentials once and checks both the public 401 and authenticated feed. Use username tester. Retrieve its password from ~/.dobivka-beta/HOSTNAME/tester on the server. Save the secrets securely outside the server. Never commit or send them in chat. The private gateway blocks the reports API and strips Authorization. Leave cloud sign-in disabled in this configuration. For reports access tunnel port 8080 over SSH, open /dashboard.html and use ADMIN_TOKEN from .env.

For manual scheduling only, the hourly update job is

```
27 * * * * cd /home/deploy/nagradni-igri-mk && bash release/update.sh >> "$HOME/dobivka-update.log" 2>&1
```

Adjust the path. Monitor the log. This job accepts only generated content changes on main and takes a PostgreSQL snapshot before updates. When code changes, inspect git diff HEAD origin/main, pull with git pull --ff-only and rerun beta.sh. If a build fails after the pull, rerun beta.sh after fixing the cause. To roll back, check out the prior working commit and rerun beta.sh with the same directory and .env. Never use compose down -v. Keep encrypted off-host backups with retention and test pg_restore into an isolated database before release. The update snapshots alone do not protect user data between updates.

## Android

Mobile builds produces a debug APK and an unsigned AAB for mk.dobivka.app. Use a fresh Actions run for each version code. Both artifacts contain the rewards UI only. The private web preview retains Lotto. Leave FEED_URL unset while testing packaged snapshots. No credentials are embedded. Before a connected release, after owner approval, serve read-only feeds and artwork over public HTTPS with Android origin https://localhost allowed. Never point clients at the password-protected beta. Set repository variable FEED_URL to that HTTPS origin, run Mobile builds again and verify updates and offline fallback on a physical Android device.

Download and extract the unsigned artifact. On a trusted machine with JDK 21 run

```bash
bash release/sign.sh /path/to/app-release.aab --create
```

Use --create only once. Back up ~/.dobivka/upload.p12 and retain its password separately. On later releases omit --create. Upload only app-release-signed.aab through the Play Console testing track. Check the package ID and version code, publisher verification, content rating, target audience, ads declaration, data safety, contest policies, image permissions and public privacy/support links. Use the rewards description in STORE.md without the Lotto paragraph. Capture current phone screenshots from the shipped build. Verify Macedonian and Albanian text, receipts and restore, external organizer links, camera and notification denial, saved games after an upgrade and airplane mode. Cloud accounts and push providers are optional separate integrations. Do not advertise them in this build.

## Release gate

Keep private until the server test and mobile jobs pass, reviewed dates and direct links are checked, and the owner approves publication. Inspect admin/coverage.json after discovery. Search-only means a search task exists without a direct site. Checked means the site job returned without error. Neither guarantees that all games were found. Investigate reviewedWithoutExactSource, check public/checks.json and review held records before changing the approved feed.

## Phone publishing

Open https://YOUR-HOST/admin.html over HTTPS. Enter the private tester credentials at the gateway and then the owner key and authenticator code. Keep the owner key separate from the tester password in your password manager. Rotate a compromised key in .env and recreate the API container. Sign out when finished. The separate reports dashboard stays tunnel-only.

Review lists pending items first. Select Edit & approve, enter the dates, then save the draft. Use Campaigns to correct an existing game. Finished and Winners can classify posts without invented dates. Reject suppresses an unwanted link. Undo works before publication. Tap Publish and confirm to commit all staged changes. Unsaved edits stay in the tab. Reload after a conflict and reapply the changes. Sign-in lasts one hour at most and a service restart invalidates sessions.

The connected website reads the published catalogue on refresh. New active campaigns can trigger configured web push. Publication stores overrides and decisions in the PostgreSQL editorial table. Keep one API replica. Back up the database before upgrades and never remove the database volume during updates. The update job imports new pending links from GitHub without replacing editorial decisions. Company monitoring remains managed in GitHub. Changes do not update the separate static preview, GitHub files or already bundled offline copies. Native clients must point to a reachable connected feed.

## Notifications

The connected PostgreSQL installation generates and persists Web Push keys on first boot when no VAPID pair is provided. Keep the database backups private. For existing keys set VAPID_PUBLIC, VAPID_PRIVATE and VAPID_CONTACT together before the first start. A key change requires devices to resubscribe.

Enable alerts in the signed-in admin page on a trusted phone. The admin subscription uses a separate service worker and sends only the number of new pending links on content refresh. It persists across sign-out. Disable it before sharing the device. Schedule the update command above to import GitHub discoveries. The private static snapshot has no background delivery.

Web users opt in under Settings. Published active campaigns and winner announcements trigger alerts. Optional native alerts for server publications require ONESIGNAL_APP_ID and ONESIGNAL_KEY on the API server and the same app ID in the mobile build. Keep the private key off clients. Test delivery on a subscribed physical device before launch.

## Owner setup and operations

1. The first private installation generates ADMIN_TOKEN and ADMIN_TOTP_SECRET in the protected server .env file. For an older installation without a seed, generate one with `openssl rand 20 | base32` and provision it privately before recreating the API. Never paste either value in chat or put it in a web build.
2. Save the key in a password manager. Enter the separate Base32 seed manually in an authenticator as a time-based account named Dobivka, SHA-1, six digits, 30 seconds. Keep an offline recovery copy. Synchronize the server clock. Open /admin.html and enter the key and current code. If the device is lost, replace both values, update protected backups and recreate the API. Recovery requires server access.
3. History restores the complete editorial state before a selected publication. The last 15 changes survive restarts. A restore is itself recorded. It cannot retract delivered alerts. Repeated tracking URLs and close title matches from rejected sources are marked for review and kept in the queue.
4. Run `bash release/restore-check.sh` for an immediate isolated restore drill. Supply an existing dump as its first argument to test that file. The scratch database is removed on exit. Copy backups off-host, encrypt them and define a retention policy before launch. Monitor free space.
5. With cron installed, run `bash release/schedule.sh` once as the server deployment user. This replaces the older manual cron example. Remove a previously installed manual duplicate first. It sets hourly content updates, ten-minute health checks and nightly backup verification. Check the host journal with `journalctl -t dobivka` and configure cron mail or external monitoring for off-host alerts. A host cannot report its own total outage.
6. Only after owner approval, use compose.public.yaml instead of compose.beta.yaml in the Compose command, then reinstall the schedule with DOBIVKA_MODE=public. The public profile drops the tester gate but keeps editor authentication. Verify the public /play/campaigns.json response, login challenge and privacy, terms and support URLs on a separate device. The Play feed uses a checked campaign list, explicitly reviewed posts and a restricted-content filter. Check sources and rights manually as well.
