---
name: release-process
description: Executable steps and commands to prepare, test, package, and publish a release of the Walker Garmin app.
---

# Walker App Release Process

**When a release may ship:** bug fixes and dependency upgrades ship without asking, once the bug is reproduced and fixed with a test. A release with new features (or fixes mixed with unreleased features) needs William's go-ahead. At most one release a day, none while the previous version is in review.

This skill is split into two halves: **Part 1 (Release Preparation)** and **Part 2 (Release Execution & Publication)**.

---

## PART 1: RELEASE PREPARATION

Perform this part to check constraints, test compatibility, and prepare the local store metadata.

### 1. Code & Asset Sanity Checks
* **Layout Debugging Override Check**: 
  - Open [WalkerView.mc](file:///Users/wwarby/GIT/walker/source/WalkerView.mc) and search for the max width / static value overrides around line 434–460.
  - Verify that both layout overrides and screenshot static values are commented out inside `/* ... */` block comments.
* **BETA Label Check**: 
  - Check the app name in [resources/strings.xml](file:///Users/wwarby/GIT/walker/resources/strings.xml) and all localized strings in [resources-*/strings.xml](file:///Users/wwarby/GIT/walker/).
  - Ensure that the value for `<string id="appName">` does not contain the word `BETA` (e.g., it must be exactly `Walker` or its translated name).

### 2. Automated Unit Tests & Localization / Integrity Checks
- Run the full tracked test suite (Python project integrity + Monkey C Run No Evil unit tests on AMOLED and low-memory targets):
  ```bash
  ./test/run_tests.sh
  ```
- This verifies:
  - `manifest.xml` ↔ `monkey.jungle` parity and all `Layout.mc` files
  - 100% translation key parity across all 36 `resources-*/strings.xml` files, no `BETA` in `appName`, and FIT `:units` ≤ 15 UTF-8 bytes
  - All 36 localized Connect IQ Store descriptions (`metadata/description.txt` + `metadata/descriptions/*.txt`) and `metadata/whatsnew.txt` under 4,000 chars
  - No uncommented debug/screenshot overrides in `WalkerView.mc`
  - All Monkey C unit tests (`test/WalkerTests.mc`)

### 3. Check Remote Error Logs (Garmin ERA)
Verify that no severe crash logs exist for the current version using Garmin's official ERA CLI bundled with the SDK (or local `era.jar` tooling):
```bash
SDK_BIN="$(cat "$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg")bin"
"$SDK_BIN/era" --help
```
Review any reported crashes for App ID `6cfd1ea6-e841-4c6a-98d2-b87a0b68ee74` and resolve them before releasing.

### 4. Bumping Version & Release History
- **manifest.xml**: Open [manifest.xml](file:///Users/wwarby/GIT/walker/manifest.xml) and bump the `version` attribute in the `<iq:application>` tag (e.g. `version="1.9.0"`).
- **README.md**: Check the git logs since the last release tag:
  ```bash
  git log $(git describe --tags --abbrev=0)..HEAD --oneline
  ```
  Open [README.md](file:///Users/wwarby/GIT/walker/README.md) and update the **Changelog** section with non-technical, user-facing version details.

### 5. Multi-Device Compatibility Testing
Run the functionality test suite in the simulator on representative watch models of various screen resolutions and age (and run the `add-device-support` visual verification harness for any newly added devices).

### 6. Local Store Metadata Updates
Update the permanent store metadata text files in `metadata/`:
- [metadata/description.txt](file:///Users/wwarby/GIT/walker/metadata/description.txt)
- [metadata/whatsnew.txt](file:///Users/wwarby/GIT/walker/metadata/whatsnew.txt) (user-facing, non-technical release notes)

### 7. Refresh Store Figures on the Website
The website hero and its structured data (Google star ratings) show the Connect IQ Store rating, review count and downloads from [_data/store.yml](file:///Users/wwarby/GIT/walker/_data/store.yml). Refresh them:
```bash
curl -s https://apps.garmin.com/api/appsLibraryExternalServices/api/asw/apps/6cfd1ea6-e841-4c6a-98d2-b87a0b68ee74 \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print(f\"rating: {d['averageRating']}\nreviews: {d['reviewCount']}\ndownloads: {d['downloadCount']}\")"
```
Copy the three values into `_data/store.yml` and include it in the release commit.

---

## PART 2: RELEASE EXECUTION & PUBLICATION

Perform this part to compile, commit, push, create a GitHub release, and upload/publish updates to the Connect IQ Store.

### 1. Commit and Merge Changes
- Commit your local preparation changes to a feature branch (e.g. `release/vX.Y.Z`):
  ```bash
  git add manifest.xml README.md metadata/description.txt metadata/whatsnew.txt _data/store.yml
  git commit -m "chore: prepare release vX.Y.Z"
  ```
- Push and raise a pull request:
  ```bash
  git push origin release/vX.Y.Z
  gh pr create --title "Release vX.Y.Z" --body "Release checks completed."
  ```
- Merge the PR to `master` and delete the branch:
  ```bash
  gh pr merge <pr_number> --squash --delete-branch
  ```

### 2. Compile Release App Bundle (.iq)
Build the final production `.iq` bundle:
```bash
SDK_BIN="$(cat "$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg")bin"
PATH="$SDK_BIN:/opt/homebrew/opt/openjdk@17/bin:$PATH" monkeyc -f monkey.jungle -y /Users/wwarby/ConnectIQ/developer_key.der -o bin/walker.iq -e -r
```

### 3. Create GitHub Release
Create a release tag on GitHub and upload the compiled bundle:
```bash
gh release create vX.Y.Z bin/walker.iq --title "vX.Y.Z" --notes "Release notes for version vX.Y.Z"
```

### 4. Upload & Publish to Garmin Connect IQ Store
Open `https://apps.garmin.com/developer/965352cf-b6f0-4c7b-948a-89e949ed1d8f/apps/6cfd1ea6-e841-4c6a-98d2-b87a0b68ee74/edit`, upload `bin/walker.iq`, and update Description and What's New from `metadata/description.txt` and `metadata/whatsnew.txt`.

- **No API**: drive the dashboard with Claude in Chrome. The file input can't be filled by typing a path: use the `postMessage` upload recipe in the `store-release` skill (Garmin Connect IQ section). "Trouble communicating with our servers" means the upload failed: retry once.
- **New version**: on the app page choose **Upload New Version**, attach `bin/walker.iq`, enter the version, then **Upload and publish**. A release goes to the production listing only, never Beta.
- **Private beta** ("Walker BETA", https://apps.garmin.com/apps/c63bae40-b84e-4175-883b-0b7046041cd9, only William sees it): `scripts/package_beta.sh` makes `bin/walker-beta.iq` under the beta's own app id, for every watch (his epix 2 and Forerunner 970 at least). No go-ahead needed. The version is typed on the form: `<version>.BETA<n>`.
- **Details**: **Edit Details** for the description, What's New, the per-language descriptions (`metadata/descriptions/`) and the five screen images (`supporting-files/screenshots/screenshot-1..5.png`).
- **Developer email**: the listing shows it publicly. Do not change it to a personal address without William's agreement.
- Confirm the Store shows the new version before replying to anyone.
