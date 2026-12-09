# Walker

Garmin Connect IQ data field (Monkey C). `master` is the default branch; `README.md` is also the docs site (walker.wwarby.com).

Store: https://apps.garmin.com/apps/6cfd1ea6-e841-4c6a-98d2-b87a0b68ee74 (free, open source: support stays as email, handled by `feedback-triage` in the daily maintenance sweep).

- Tests: `./test/run_tests.sh` (needs the Connect IQ simulator). Structural checks only: `python3 test/test_project_integrity.py`.
  In a cloud container: `bash scripts/cloud_sim/setup.sh && source /root/ciq/env.sh && python3 scripts/cloud_sim/run_tests.py <devices>` (e.g. `venu3 fenix6pro`; see `scripts/cloud_sim/README.md`).
- Skills in `.claude/skills/`: `release-process`, `add-device-support`, `functionality-test`, `feedback-triage`. `garmin-devices`, `garmin-simulator` and `disk-hygiene` are global.
- Never ship with the debug/screenshot overrides in `source/WalkerView.mc` uncommented.
- FIT `:units` strings must be at most 15 UTF-8 bytes; longer crashes the watch on start-up.
- Keep memory use low: data fields on older watches have 32KB.
- Changelogs and store notes describe user-facing benefits only.
- Contact form: the site's "Get in touch" form (`_layouts/home.html`, `assets/site/contact.js`, strings `contact_*`/`form_*` in every `_data/i18n/*.yml`) posts to the Cloudflare Worker `walker-contact` in `contact-worker/` at `walker-api.wwarby.com`, which checks invisible Turnstile and emails walker@wwarby.com through Resend. Deploy: `cd contact-worker && npx wrangler deploy` (secrets `TURNSTILE_SECRET`, `RESEND_API_KEY`); tests: `cd contact-worker && node --test`. Details in `contact-worker/README.md`.
- Feature branches and conventional commits; never push to `master`. Merge your own PRs once ready (squash). Bug-fix releases ship without asking; a release with new features needs William's go-ahead (`release-process`). Replies to users happen in the daily maintenance sweep (`feedback-triage`).

## Disk hygiene

The generic rules, the end-of-task clean-up and the `scripts/clean.sh` contract are in the global `disk-hygiene` skill. Specific to Walker:

- Device builds go to `bin/walker-<device>.prg`, the release to `bin/walker.iq`, unit test builds to `/tmp/walker_tests_<device>.prg` (set by `test/run_tests.sh`), cloud test builds and logs to `bin/cloud-sim/` (set by `scripts/cloud_sim/run_tests.py`). No `bin2/`, `bin-pr16/` or similar.
- The Connect IQ simulator is shared by every Garmin project (`garmin-simulator` skill). Once it has quit, `scripts/clean.sh --apply` also clears its Walker debug copies.
- `scripts/clean.sh --apply --scratch` also deletes untracked `scratch/` files (`--scratch` alone is still a dry run). Check the list first: `scratch/` can hold scripts that exist nowhere else. `scratch/run_settings_tests_epix2.py` is tracked and stays.
- Never delete `bin/walker.iq`, `bin/store/`, `bin/store_upload.json` or crash JSON.
