---
name: disk-hygiene
description: Measure and reclaim the disk space Walker uses (bin/ builds, /tmp unit test builds, its Connect IQ simulator files, scratch/) with scripts/clean.sh. Use when William says "clean up this project", at the end of a big task, when disk is low, or when a build fails with "no space left on device".
---

# Walker disk hygiene

Walker is a Garmin Connect IQ data field (Monkey C, built with `monkeyc`). Its website is `README.md` served by GitHub Pages, so there is no Node, Xcode, Cargo or Gradle output to clean. The Mac is shared by many projects: touch only what Walker owns.

## What Walker owns

| Where | What | Rebuilt by |
|---|---|---|
| `bin/` | Device builds (`walker-<device>.prg` and sidecar files), `gen/`, `mir/`, `internal-mir/`, `external-mir/`, release package `walker.iq` | `monkeyc` |
| `/tmp/walker_tests_*` | Unit test builds and output | `test/run_tests.sh`, on every run |
| `$(getconf DARWIN_USER_TEMP_DIR)com.garmin.connectiq/GARMIN/Debug/WALKER-*` | Debug copies in the Connect IQ simulator | The simulator, on the next run |
| `scratch/` | Temporary files (gitignored) | Nothing: check before deleting |

The Connect IQ SDKs and device files under `~/Library/Application Support/Garmin/ConnectIQ`, the simulator itself and `WALKERPRO-*` files are shared with `walker-pro`, `pacemaker` and other Garmin projects. Never delete them.

## Steps

1. Dry run, always first:
   ```bash
   scripts/clean.sh
   ```
   It prints free disk space, the project's biggest folders, then each item with its size under "Will delete", "Needs your call" and "Left alone". It keeps `bin/walker.iq` and the newest device build, and it skips `bin/` and `/tmp` while a Walker build or test run is going, and the simulator files while the simulator is running.
2. Show William the dry-run totals and the "Needs your call" list. Delete only after William confirms, unless William said "just do it":
   ```bash
   scripts/clean.sh --apply
   ```
   Add `--scratch` only if William agreed to delete the untracked `scratch/` files listed. Tracked files are never deleted.
3. Simulators: if the Connect IQ simulator is running and this task started it, quit it with "Quit Simulator" (see the `garmin-simulator` skill), then run `scripts/clean.sh --apply` again to clear its Walker debug copies. If another project may be using it, leave it and say so. If the dry run lists Xcode simulators named "Walker ...", offer to delete them by UDID with `xcrun simctl delete`; never delete any other simulator.
4. Report the space freed and the free space left; the script's last line has both.

## Keeping it this way

- Build device `.prg` files only into `bin/walker-<device>.prg` and the release into `bin/walker.iq`. Never make `bin2/`, `bin-pr16/` or similar.
- If a new tool writes rebuildable output, add it to `scripts/clean.sh` and `.gitignore` in the same PR, keep the dry run as the default, and never use a wildcard that could reach another project's files.
