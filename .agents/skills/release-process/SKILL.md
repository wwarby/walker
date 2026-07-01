---
name: release-process
description: Executable steps and commands to prepare, test, package, and publish a release of the Walker Garmin app.
---

# Walker App Release Process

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

### 2. Localization & Translation Audit
- Check if all localized string files are up to date with the default English resource keys:
  ```bash
  python3 scratch/audit_translations.py
  ```
- If keys are missing, ask the LLM (Antigravity) to translate the missing keys to the target locales, add them to `scratch/apply_translation_fixes.py`, and run the script:
  ```bash
  python3 scratch/apply_translation_fixes.py
  ```

### 3. Check Remote Error Logs (Garmin ERA)
Verify that no severe crash logs exist for the current version:
```bash
# Compile the log downloader
PATH="/opt/homebrew/opt/openjdk@17/bin:$PATH" javac -cp "/Users/wwarby/Library/Application Support/Garmin/ConnectIQ/Sdks/connectiq-sdk-mac-9.2.0-2026-06-09-92a1605b2/bin/era.jar" scratch/GetCrashLogs.java

# Download crash logs to JSON
PATH="/opt/homebrew/opt/openjdk@17/bin:$PATH" java -cp "/Users/wwarby/Library/Application Support/Garmin/ConnectIQ/Sdks/connectiq-sdk-mac-9.2.0-2026-06-09-92a1605b2/bin/era.jar:." GetCrashLogs
```
Review `walker_crashes.json` and ensure all issues are resolved.

### 4. Bumping Version & Release History
- **manifest.xml**: Open [manifest.xml](file:///Users/wwarby/GIT/walker/manifest.xml) and bump the `version` attribute in the `<iq:application>` tag (e.g. `version="1.7.2"`).
- **README.md**: Check the git logs since the last release tag:
  ```bash
  git log $(git describe --tags --abbrev=0)..HEAD --oneline
  ```
  Open [README.md](file:///Users/wwarby/GIT/walker/README.md) and update the **Release History** section with version details.

### 5. Multi-Device Compatibility Testing
Run the functionality test suite in the simulator on 10 representative watch models of various screen resolutions and age:
1. **fenix5x**: 240x240 round, older generation, 32KB memory limit.
2. **epix2**: 416x416 AMOLED round, modern generation.
3. **fr245**: 240x240 round, popular older running watch.
4. **fr965**: 454x454 AMOLED round, modern high-end running watch.
5. **venu3**: 454x454 AMOLED round, modern active watch.
6. **venusq**: 240x240 rectangle, older square watch.
7. **venusq2**: 320x360 AMOLED rectangle, modern square watch.
8. **vivoactive4**: 260x260 round, older active watch.
9. **vivoactive5**: 390x390 AMOLED round, modern active watch.
10. **fenix847mm**: 454x454 AMOLED round, latest generation flagship.

### 6. Local Store Metadata Extraction
Prepare the store metadata locally:
- Save the current app edit page from your browser as `scratch/edit_page.html`:
  - URL: `https://apps.garmin.com/developer/965352cf-b6f0-4c7b-948a-89e949ed1d8f/apps/6cfd1ea6-e841-4c6a-98d2-b87a0b68ee74/edit`
- Parse the HTML and extract the metadata:
  ```bash
  python3 scratch/parse_metadata.py
  ```
- Open `garmin_app_metadata.json` in the project root and update the description or `whatsNew` fields locally to reflect changes for this release.

---

## PART 2: RELEASE EXECUTION & PUBLICATION

Perform this part to compile, commit, push, create a GitHub release, and upload/publish updates to the Connect Store.

### 1. Commit and Merge Changes
- Commit your local preparation changes to a feature branch (e.g. `release/vX.Y.Z`):
  ```bash
  git add manifest.xml README.md resources/strings.xml garmin_app_metadata.json
  git commit -m "chore: prepare release vX.Y.Z"
  ```
- Push and raise a pull request:
  ```bash
  git push origin release/vX.Y.Z
  gh pr create --title "Release vX.Y.Z" --body "Release checks completed."
  ```
- Merge the PR to `main` and delete the branch:
  ```bash
  gh pr merge <pr_number> --merge --delete-branch
  ```

### 2. Compile Release App Bundle (.iq)
Build the final production `.iq` bundle:
```bash
PATH="/Users/wwarby/Library/Application Support/Garmin/ConnectIQ/Sdks/connectiq-sdk-mac-9.2.0-2026-06-09-92a1605b2/bin:/opt/homebrew/opt/openjdk@17/bin:$PATH" monkeyc -f monkey.jungle -y /Users/wwarby/ConnectIQ/developer_key.der -o bin/walker.iq -e -r
```

### 3. Create GitHub Release
Create a release tag on GitHub and upload the compiled bundle:
```bash
gh release create vX.Y.Z bin/walker.iq --title "vX.Y.Z" --notes "Release notes for version vX.Y.Z"
```

### 4. Upload & Publish to Garmin Connect IQ Store
Automatically publish your new version and metadata updates:
- Run the publication script:
  ```bash
  python3 scratch/publish_app.py
  ```
- When prompted, paste the `Cookie` header value copied from your logged-in browser session to authenticate the API request. The script will automatically upload `bin/walker.iq` and push the updated metadata from `garmin_app_metadata.json` to the store!
