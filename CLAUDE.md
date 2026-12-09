# Walker

Garmin Connect IQ data field (Monkey C). `master` is the default branch; `README.md` is also the docs site (walker.wwarby.com).

Store: https://apps.garmin.com/apps/6cfd1ea6-e841-4c6a-98d2-b87a0b68ee74 (free, open source: support stays as email, handled by `feedback-triage` in the daily maintenance sweep).

- Tests: `./test/run_tests.sh` (needs the Connect IQ simulator). Structural checks only: `python3 test/test_project_integrity.py`.
- Walker's own skills in `.claude/skills/`: `release-process`, `add-device-support`, `functionality-test`, `feedback-triage`. The others there are copies of William's shared skills (see Shared context).
- Never ship with the debug/screenshot overrides in `source/WalkerView.mc` uncommented.
- FIT `:units` strings must be at most 15 UTF-8 bytes; longer crashes the watch on start-up.
- Keep memory use low: data fields on older watches have 32KB.
- Changelogs and store notes describe user-facing benefits only.
- Feature branches and conventional commits; never push to `master`. Store releases and replies to users happen in the daily maintenance sweep; outside it they need William's go-ahead.

## Shared context

Synced from wwarby/claude-config @ 11605c7 (2026-12-09). William's global rules are its `CLAUDE.md`: this repo is public, so they are not copied here; every thread of the Walker Claude project has the config repo linked, and on the MacBook it is `~/.claude`. Copied in, each marked `<!-- shared: ... -->`: the skills `disk-hygiene`, `garmin-devices`, `garmin-simulator`, `visual-qa`, `marketing-site`, `seo-and-aso`, `browser-automation`, `store-release`, `sync-shared-context`, `learn-from-conversation`, and `.claude/knowledge/` (`languages.md`, `garmin-connect-iq.md`). Change them upstream (`learn-from-conversation`), not here; resync when this record is over a week old (`sync-shared-context`). Project-specific rules in this file override them.

Deliberate differences from the shared rules:

- The website uses every watch language (35), not the Connect IQ Store's 28: William asked for it (Dec 2026).
- The site is served from the repo root, not `docs/`; `_config.yml` keeps everything else out of the build.

## Disk hygiene

The generic rules, the end-of-task clean-up and the `scripts/clean.sh` contract are in the `disk-hygiene` skill. Specific to Walker:

- Device builds go to `bin/walker-<device>.prg`, the release to `bin/walker.iq`, unit test builds to `/tmp/walker_tests_<device>.prg` (set by `test/run_tests.sh`). No `bin2/`, `bin-pr16/` or similar.
- The Connect IQ simulator is shared by every Garmin project (`garmin-simulator` skill). Once it has quit, `scripts/clean.sh --apply` also clears its Walker debug copies.
- `scripts/clean.sh --apply --scratch` also deletes untracked `scratch/` files (`--scratch` alone is still a dry run). Check the list first: `scratch/` can hold scripts that exist nowhere else. `scratch/run_settings_tests_epix2.py` is tracked and stays.
- Never delete `bin/walker.iq`, `bin/store/`, `bin/store_upload.json` or crash JSON.
