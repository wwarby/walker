---
name: disk-hygiene
description: Find and reclaim disk space used by Walker build and test output (bin/, /tmp unit test builds, simulator debug copies) with scripts/clean.sh. Use when disk is low, a build fails with "no space left on device", bin/ has grown large, or when asked to clean up Walker or free space.
---

# Walker disk hygiene

Walker is a Monkey C data field built with `monkeyc`; the website is `README.md` served by GitHub Pages, so there is no `node_modules` or site build to clean.

## Steps

1. Dry run first, always:
   ```bash
   scripts/clean.sh
   ```
   Add `--verbose` to list every item. Show William the totals before deleting anything.
2. Delete only after the dry run looks right:
   ```bash
   scripts/clean.sh --apply
   ```
3. Rebuild anything you still need: `./test/run_tests.sh` for tests, the `monkeyc` commands in `functionality-test` or `release-process` for `.prg` and `.iq` files.

## What it deletes

| Where | What | Rebuilt by |
|---|---|---|
| `bin/` | `.prg`, `.prg.debug.xml`, per-device settings and FIT JSON, `gen/`, `mir/`, `store/` | `monkeyc` |
| `/tmp/walker_tests_*` | Unit test builds and output | `test/run_tests.sh` |
| Simulator `GARMIN/Debug/WALKER-*` | Debug symbol copies | The simulator, on the next run |

It skips the simulator files while the simulator is running and the `/tmp` files while tests are running, and refuses any path git tracks.

## What it never deletes

These show under "Left alone". Delete them by hand only with William's go-ahead:

- `bin/walker.iq`: the release package. Keep it until the Store upload in `release-process` is done.
- `bin/store_upload.json`: Store listing text.
- `scratch/`: working scripts; `scratch/run_settings_tests_epix2.py` is tracked and used by `functionality-test`.
- `*crashes.json` in the repo root: downloaded crash reports.
- Older Connect IQ SDKs and `Devices` under `~/Library/Application Support/Garmin/ConnectIQ`: shared with `walker-pro`, `pacemaker` and other Garmin projects. Remove an old SDK only with the SDK Manager, and never the one named in `current-sdk.cfg`.
- `WALKERPRO-*` and other apps' files in the simulator folder.

## Adding a new kind of output

If a new tool writes rebuildable files, add them to `scripts/clean.sh` and `.gitignore` in the same PR, and keep the dry run as the default.
