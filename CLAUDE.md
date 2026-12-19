# Walker

Garmin Connect IQ data field (Monkey C). `master` is the default branch; `README.md` is also the docs site (walker.wwarby.com).

Store: https://apps.garmin.com/apps/6cfd1ea6-e841-4c6a-98d2-b87a0b68ee74 (free, open source: support stays as email, handled by `feedback-triage` in the daily maintenance sweep).

Phase: live

Shared context: wwarby/claude-config, read live (never copied). Platform files: apps.md, garmin.md, web.md, macbook.md.

- Tests: `./test/run_tests.sh` (needs the Connect IQ simulator). Structural checks only: `python3 test/test_project_integrity.py`.
  In a cloud container: `bash scripts/cloud_sim/setup.sh && source /root/ciq/env.sh && python3 scripts/cloud_sim/run_tests.py <devices>` (e.g. `venu3 fenix6pro`; see `scripts/cloud_sim/README.md`).
- Skills in `.claude/skills/`: `release-process`, `add-device-support`, `functionality-test`, `feedback-triage`. `garmin-devices`, `garmin-simulator` and `disk-hygiene` are global.
- Never ship with the debug/screenshot overrides in `source/WalkerView.mc` uncommented.
- FIT `:units` strings must be at most 15 UTF-8 bytes; longer crashes the watch on start-up.
- Keep memory use low: data fields on older watches have 32KB.
- Changelogs and store notes describe user-facing benefits only.
- Contact form: the site's "Get in touch" form (`_layouts/home.html`, `assets/site/contact.js`, strings `contact_*`/`form_*` in every `_data/i18n/*.yml`) posts to the Cloudflare Worker `walker-contact` in `contact-worker/` at `walker-api.wwarby.com`, which checks invisible Turnstile and emails walker@wwarby.com through Resend. Deploy: `cd contact-worker && npx wrangler deploy` (secrets `TURNSTILE_SECRET`, `RESEND_API_KEY`); tests: `cd contact-worker && node --test`. Details in `contact-worker/README.md`.
- Conventional commits. When a release may ship is in `release-process`. Replies to users happen in the daily maintenance sweep (`feedback-triage`). PRs here have no CI beyond Copilot's review; Pages deploys about a minute after merge.

## Website (walker.wwarby.com)

- GitHub Pages builds Jekyll from the root of `master` (`CNAME` file; DNS-only, not proxied by Cloudflare). `_config.yml` keeps internal files (this file, `README.md`, app source) out of the build. Local preview in a cloud container: `gem install 'jekyll:3.10.0' kramdown-parser-gfm webrick`, then `jekyll build -d <out>`.
- `_layouts/home.html` renders every page. The long-form sections (setup guides, FAQ, devices, languages, changelog) are cut out of `README.md` at build time on its `<a name="...">` markers, so the README stays the single source: keep the markers (the Store description links to `/#installation` and `/#faq`).
- Languages: every watch-app language (William's ask, Dec 2026, so the site is translated although open-source apps normally aren't), working like `rainbow-yatzy-site`: a page per language at `/<slug>/` from `index.<code>.html` stubs, English at `/`; strings in `_data/i18n/<code>.yml` with key-by-key fallback to `en.yml`; languages in `_data/languages.yml`; browser language picks it, a choice saved in localStorage `lang` wins. Machine translations: when English copy changes, update every language. A translation's `install_md` must mirror the README install section exactly (same markers in order, one `####` heading and numbered list per family, same step counts), or be deleted so that language falls back to English. `hero_scale`/`pro_scale` shrink a language's headings to fit.
- Setup guide: a "Your watch" picker shows one family's steps; families are README `####` sections after `<a name="install-<family>">`, and `_data/install_watches.yml` maps every watch to its family.
- Usage analytics: every page loads the shared cookie-free script (`https://i.wwarby.com/s.js`, source `walker-site`); events, placements and the footer opt-out are in `docs/analytics.md`, kept in step with the site. No other visitor analytics.
- Walker Pro promotion (`_includes/pro.html`, `#pro`; facts in `_data/pro.yml`, strings `pro_*`): it must read as an ad for a separate product (William, Dec 2026): framed dark card, Walker Pro's own logo, Plus Jakarta Sans, amber. Keep that separation in any later Pro marketing.
- William loves the desktop design: make phone changes inside the 860px and 560px media queries only. Toggles never change width when switched. Screenshot 360, 390, 430 and 1440 px with Playwright after any site change.
- The hero's Store rating, reviews and downloads come from `_data/store.yml`, which `release-process` refreshes from the Store's public API. JSON-LD is in `_includes/structured-data.html`.

## Disk hygiene

The generic rules, the end-of-task clean-up and the `scripts/clean.sh` contract are in the global `disk-hygiene` skill. Specific to Walker:

- Device builds go to `bin/walker-<device>.prg`, the release to `bin/walker.iq`, unit test builds to `/tmp/walker_tests_<device>.prg` (set by `test/run_tests.sh`), cloud test builds and logs to `bin/cloud-sim/` (set by `scripts/cloud_sim/run_tests.py`). No `bin2/`, `bin-pr16/` or similar.
- The Connect IQ simulator is shared by every Garmin project (`garmin-simulator` skill). Once it has quit, `scripts/clean.sh --apply` also clears its Walker debug copies.
- `scripts/clean.sh --apply --scratch` also deletes untracked `scratch/` files (`--scratch` alone is still a dry run). Check the list first: `scratch/` can hold scripts that exist nowhere else. `scratch/run_settings_tests_epix2.py` is tracked and stays.
- Never delete `bin/walker.iq`, `bin/store/`, `bin/store_upload.json` or crash JSON.
