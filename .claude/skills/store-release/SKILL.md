---
name: store-release
description: Shipping William's apps to the stores — App Store Connect and TestFlight through the ASC API scripts (TestFlight always current, build numbers, versions, submission, IAPs, gotchas), Google Play, the Garmin Connect IQ store (browser upload recipe, field limits) and notarised Mac downloads with Sparkle. Use when uploading a build, preparing or submitting a version, releasing an update, setting up release scripts in a new app, or when a store step fails.
---
<!-- shared: wwarby/claude-config skills/store-release @ 11605c7 -->

# Store releases

Automate through an API, CLI or connector wherever one exists; drive the store's web UI with Claude in Chrome only where none does. Record every store lesson here (`learn-from-conversation`). Store screenshots are a separate step → `store-screenshots`.

## When a release may ship

- **Bug fixes ship without asking**: once a bug is identified, reproduced and fixed with a test, a version bump and release go out on their own (the daily sweep does this, `support-and-maintenance`), dependency upgrades too. At most one release per app per day, none while the previous version is in review.
- **A first release, or one with new features, needs William's go-ahead.** Get it ready (build on TestFlight, store text and release notes in every language), then ask. A release that mixes fixes with unreleased features counts as a feature release.

## Apple: App Store Connect and TestFlight

**Scripts, not fastlane.** Each app carries small dependency-free Node scripts against the App Store Connect API, copied from Rainbow Yatzy (`Tools/Release/`) or Sunny Putt (adds submission and IAP tools):

| Script | Does |
|---|---|
| `release.sh [build] [ios\|mac]` | XcodeGen, `xcodebuild archive`, export with `destination=upload` and the API key, dSYM upload to Sentry |
| `asc.mjs` | Minimal ASC API client (JWT from the key) |
| `profile.mjs` | Refreshes the provisioning profile |
| `testflight.mjs --fix` | Puts any missing build into the Internal TestFlight group; exits 1 while a gap remains |
| `prepare-version.mjs <ver> <build>` | Creates the iOS and Mac versions, attaches the build, writes every language's listing |
| `submit.mjs`, `store-text.mjs`, `review-details.mjs`, `iap-*.mjs` | Submission, listing text, review notes, in-app purchases and prices (Sunny Putt) |

Secrets in `~/.config/<app>/secrets.env` (`ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_PATH`, `SENTRY_*`), never committed. Team `57KPKGV2SY`. Store text lives in `Marketing/AppStore/` in fastlane's `metadata/` layout, rendered by a script.

**Rules**

- **TestFlight is never behind the store.** Every build that is live or in review is also in the Internal TestFlight group, iOS and Mac. Upload every release build to TestFlight first; run `testflight.mjs --fix` after each upload has processed and before any submission.
- **Build numbers are UTC `yyyymmddHHMM`** (`date -u +%Y%m%d%H%M`), so they always rise. Never the commit count (it shrinks after squash merges).
- Mac builds upload as an installer package signed with the "3rd Party Mac Developer Installer" certificate; iOS and Mac are one universal purchase where both exist.

**Gotchas**

- Apple refuses a new version while the previous one is in review: prepare the next one after approval.
- An app's first in-app purchase must be submitted together with a version.
- The API can't create an app record: William creates it once in App Store Connect (or drive the web UI).
- CloudKit: deploy the schema to Production before the first TestFlight build that syncs; only additive model changes after that.
- App Store sub-descriptions (subtitle-style fields) have tight per-language limits (Rainbow Yatzy: 55 characters); check every locale.
- App Review contact phone: in `CLAUDE.md`.

## Google Play

- fastlane `supply` for listing metadata and an `internal` lane uploading the bundle to the internal track as a draft (rainbow-yatzy `android/fastlane/Fastfile`, key from `PLAY_JSON_KEY`). Nothing else is automated yet.
- Blocked until William's Play identity verification is finished (needs a physical Android phone).
- Android starts only once the Apple version is submitted (`new-app`).

## Garmin Connect IQ

- Build the `.iq` with the repo's script (`scripts/build.py --package [--beta]` or `monkeyc -e -r`). Before any upload run the unit tests on one newer watch (venu3) and one 128 KB watch (fenix6pro or fr245m).
- **Upload** has no API. Drive the developer dashboard in Chrome: the app's update form takes the `.iq` through a file input. Serve the package from `scratch/` on 127.0.0.1 with a page that `fetch`es it and `postMessage`s the bytes to `window.opener` (origin `https://apps.garmin.com`); on the Garmin tab, listen for the message, put the File into the input with a `DataTransfer`, and open the popup from a button you click (a scripted `window.open` is blocked). Step 2 shows the listing: update What's New, then Submit. "Trouble communicating with our servers" after upload means it failed: retry once. "Latest app version" on the form is the reliable check; the public page lags.
- **Listing limits:** title 50 characters; description and What's New 4,000; hero image 1440×720; up to 5 screenshots of 150 KB each; a 64-colour icon variant for MIP watches. Listings in the store's 28 languages (`knowledge/languages.md`).
- Private betas ("<App> BETA") can be uploaded freely for William to test on his watch.
- Crash reports: the SDK's `era` CLI (ERA); ratings, reviews and download counts from the store's public API (walker `release-process` skill).

## Mac apps outside the store (open source)

`scripts/release.sh "notes"` in gloaming and hither: Developer ID signing, notarise and staple the app, a DMG styled by Finder AppleScript, sign/notarise/staple the DMG, Sparkle appcast, GitHub Release; links point at `releases/latest/download/…`. Version `year.month.n`. The notarisation key `private_keys/AuthKey_*.p8` is git-ignored. **Back up the Sparkle EdDSA key** (`generate_keys --account <app> -x`): losing it means installed copies can never update. Tauri apps (spectra-space) use the Tauri updater's `latest.json` instead.
