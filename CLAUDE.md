# Walker

Garmin Connect IQ data field (Monkey C). `master` is the default branch; `README.md` is also the docs site (walker.wwarby.com).

@.claude/rules/pr-review.md

- Tests: `./test/run_tests.sh` (needs the Connect IQ simulator). Structural checks only: `python3 test/test_project_integrity.py`.
- Skills in `.claude/skills/`: `release-process`, `add-device-support`, `functionality-test`, `garmin-devices`, `garmin-simulator`, `feedback-triage`, `disk-hygiene`.
- Never ship with the debug/screenshot overrides in `source/WalkerView.mc` uncommented.
- FIT `:units` strings must be at most 15 UTF-8 bytes; longer crashes the watch on start-up.
- Keep memory use low: data fields on older watches have 32KB.
- Changelogs and store notes describe user-facing benefits only.
- Do not translate strings into other languages; write English and ask William to have the translations done.
- Feature branches and conventional commits; never push to `master`. Merging, publishing and public replies need William's go-ahead.

## Disk hygiene

The MacBook is small and shared by many projects, so keep Walker's footprint small. Run the `disk-hygiene` skill (`scripts/clean.sh`) to clean up.

- One fixed output location per build: device builds go to `bin/walker-<device>.prg`, the release to `bin/walker.iq`, unit test builds to `/tmp/walker_tests_<device>.prg` (set by `test/run_tests.sh`). Never create a new build folder per task, branch, PR or experiment (no `bin2/`, `bin-pr16/`). If one is truly needed, delete it when the task is done.
- Simulators: Walker uses the Connect IQ simulator, which is shared by all Garmin projects. Reuse it, and quit it when you're finished if you started it. Walker needs no Xcode simulators; if one is ever needed, name it "Walker …", shut it down when done (`xcrun simctl shutdown`), and never delete simulators, runtimes, Connect IQ SDKs or device files Walker didn't create.
- Temporary files (screenshots, logs, downloads, patch exports) go in the gitignored `scratch/` folder and are deleted at the end of the task unless William asked to keep them. `scratch/run_settings_tests_epix2.py` is tracked and stays.
- Before a big build, test run or screenshot sweep (for example building every device), check free space with `df -h /System/Volumes/Data`. If less than 30 GB is free, stop and tell William before continuing.
- Never delete source code, uncommitted work, patches holding unsaved changes, or anything you're not certain is regenerable (`bin/walker.iq`, `bin/store/`, `bin/store_upload.json`, crash JSON). When in doubt, list it and ask.
