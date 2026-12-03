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
SDK_BIN="$(cat "$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg")bin"
PATH="/opt/homebrew/opt/openjdk@17/bin:$PATH" javac -cp "$SDK_BIN/era.jar" scratch/GetCrashLogs.java

# Download crash logs to JSON
PATH="/opt/homebrew/opt/openjdk@17/bin:$PATH" java -cp "$SDK_BIN/era.jar:scratch" GetCrashLogs
```
Review `walker_crashes.json` and ensure all issues are resolved.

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

---

## PART 2: RELEASE EXECUTION & PUBLICATION

Perform this part to compile, commit, push, create a GitHub release, and upload/publish updates to the Connect IQ Store.

### 1. Commit and Merge Changes
- Commit your local preparation changes to a feature branch (e.g. `release/vX.Y.Z`):
  ```bash
  git add manifest.xml README.md metadata/description.txt metadata/whatsnew.txt
  git commit -m "chore: prepare release vX.Y.Z"
  ```
- Push and raise a pull request:
  ```bash
  git push origin release/vX.Y.Z
  gh pr create --title "Release vX.Y.Z" --body "Release checks completed."
  ```
- Merge the PR to `master` and delete the branch:
  ```bash
  gh pr merge <pr_number> --merge --delete-branch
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
