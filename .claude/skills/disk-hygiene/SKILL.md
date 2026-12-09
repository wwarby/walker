---
name: disk-hygiene
description: Keep William's MacBook disk usage light. The standard every project follows (projects clean up after themselves, one build location, scratch/, shared caches and simulators off-limits), the scripts/clean.sh contract, the end-of-task clean-up, and adding a clean script where one is missing. Use at the end of any task that built, tested or generated files, when William says "clean up" or "free up space", when free space is low, or when a build fails with "no space left on device".
---
<!-- shared: wwarby/claude-config skills/disk-hygiene @ 11605c7 -->

# Disk hygiene

The MacBook is short of space and shared by every project. **Each project cleans up after itself, automatically**: the temporary files, build intermediates and caches it creates are its own job, never William's. Project-specific facts (build locations, what never to delete) live in that project's `CLAUDE.md`; everything generic is here.

## The standard

- **One build location per tool.** Never a new build folder per task, branch, PR or experiment. Worktrees go in the repo's git-ignored `.worktrees/`; where the toolchain allows, point a worktree's build at the main checkout's build folder (for example `CARGO_TARGET_DIR`) instead of making a second one. Remove a finished worktree with `git worktree remove` (never `--force` with uncommitted changes).
- **Temporary files** (screenshots, logs, tarballs, exports) go in the repo's git-ignored `scratch/` and are removed at the end of the task unless William asked to keep them. A script that needs a system temp folder names it `<project>-…` and removes it on exit (`trap`), so the clean script can find any a crash leaves behind.
- **Generated bulk** (video frames, renders, downloads, intermediates) is removed by the code that made it, in the same run, once the result is safely written.
- **Stop what you start:** dev servers, watchers, simulators and emulators. Leftover dev servers also hold ports and break the next run.
- **Simulators and emulators** are shared by every project. Reuse an existing one; name any new one `<Project> …`; shut down every one you boot (`xcrun simctl shutdown <udid>`); never delete one you didn't create. Run one heavy platform build at a time (iOS and Android together once filled the disk).
- **Shared, never cleaned from a project:** `~/.npm`, `~/.cargo`, `~/.rustup`, `~/.gradle`, `~/Library/Caches/ms-playwright`, Xcode runtimes, other projects' DerivedData, the Connect IQ SDKs, devices and simulator under `~/Library/Application Support/Garmin/ConnectIQ`. Don't install toolchains, targets or browsers a task doesn't need.
- **Check before anything big:** before a large build, a full test run or a screenshot sweep, run `df -h /System/Volumes/Data`. Under 30 GB free: stop and tell William.

## `scripts/clean.sh`: the contract

Every project that builds anything has a `scripts/clean.sh` that knows every path the project owns.

- **No arguments: dry run.** Prints free space, the project's biggest folders, anything of the project's still running, then each item under "Will delete" (with sizes), "Needs your call" and "Keeping".
- **`--apply`:** deletes exactly the "Will delete" list. Refuses while a build, test run or dev server of the project is running. Shuts down the project's booted simulators. Ends by printing the space freed and the free space left.
- **`--deep`:** also includes slow-to-rebuild items (whole build folders, `node_modules`, compiled dependency caches).
- **Only regenerable, git-ignored, untracked paths.** Keeps the latest build of each target. Never touches source, uncommitted work, `*.patch`/`*.diff` files, nested checkouts, signing material, `.env*`, the app's own data, or anything outside the project other than its own named temp folders, DerivedData and simulators. No wildcard that could reach another project's files.

This script is the sanctioned exception to trash-only deletion: it removes regenerable output only, through paths that were reviewed when it was written.

## End of every task

After any task that built, tested or generated files:

1. Run `scripts/clean.sh` (dry run), then `scripts/clean.sh --apply`. Don't ask first: everything on that list is regenerable.
2. If something of the project is still running and you didn't start it, leave it and say so.
3. Ask William only about "Needs your call" items, and before `--deep` unless free space is under 30 GB.
4. Report the space freed and the free space left in one line.

## Adding or extending a clean script

- A project that builds but has no `scripts/clean.sh`: write one to the contract above in its own PR, with its tests or a dry-run check, and add the paths it cleans to `.gitignore`.
- A change that adds a tool writing new rebuildable output: extend `scripts/clean.sh` and `.gitignore` in the same PR.
- Record the project's build locations and never-delete items in its `CLAUDE.md` under "Disk hygiene". Don't copy the generic rules from here.
