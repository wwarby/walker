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

- Build and test output is disposable: `bin/` (except `bin/walker.iq` and `bin/store_upload.json`), `/tmp/walker_tests_*` and the simulator's `GARMIN/Debug/WALKER-*` copies.
- Reclaim it with `scripts/clean.sh` (dry run) then `scripts/clean.sh --apply`. Follow the `disk-hygiene` skill.
- Never delete `scratch/`, crash JSON, Connect IQ SDKs or device files without William's go-ahead; the SDKs and devices are shared with other Garmin projects.
- Write new build or test output to `bin/` or `/tmp/walker_*`, and add it to `.gitignore` and `scripts/clean.sh`.
