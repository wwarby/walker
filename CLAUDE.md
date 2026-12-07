# Walker

Garmin Connect IQ data field (Monkey C). `master` is the default branch; `README.md` is also the docs site (walker.wwarby.com).

- Tests: `./test/run_tests.sh` (needs the Connect IQ simulator). Structural checks only: `python3 test/test_project_integrity.py`.
- Skills in `.claude/skills/`: `release-process`, `add-device-support`, `functionality-test`, `garmin-devices`, `feedback-triage`. `garmin-simulator` and `disk-hygiene` are global.
- Never ship with the debug/screenshot overrides in `source/WalkerView.mc` uncommented.
- FIT `:units` strings must be at most 15 UTF-8 bytes; longer crashes the watch on start-up.
- Keep memory use low: data fields on older watches have 32KB.
- Changelogs and store notes describe user-facing benefits only.
- Do not translate strings into other languages; write English and ask William to have the translations done.
- Feature branches and conventional commits; never push to `master`. Publishing and public replies need William's go-ahead.

## Disk hygiene

The generic rules, the end-of-task clean-up and the `scripts/clean.sh` contract are in the global `disk-hygiene` skill. Specific to Walker:

- Device builds go to `bin/walker-<device>.prg`, the release to `bin/walker.iq`, unit test builds to `/tmp/walker_tests_<device>.prg` (set by `test/run_tests.sh`). No `bin2/`, `bin-pr16/` or similar.
- The Connect IQ simulator is shared by every Garmin project (`garmin-simulator` skill). Once it has quit, `scripts/clean.sh --apply` also clears its Walker debug copies.
- `scripts/clean.sh --apply --scratch` also deletes untracked `scratch/` files (`--scratch` alone is still a dry run). Check the list first: `scratch/` can hold scripts that exist nowhere else. `scratch/run_settings_tests_epix2.py` is tracked and stays.
- Never delete `bin/walker.iq`, `bin/store/`, `bin/store_upload.json` or crash JSON.
