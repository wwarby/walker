# Walker

Garmin Connect IQ data field (Monkey C). `master` is the default branch; `README.md` is also the docs site (walker.unreasonablypopular.com).

Store: https://apps.garmin.com/apps/6cfd1ea6-e841-4c6a-98d2-b87a0b68ee74 (free, open source: support stays as email, handled by `feedback-triage` in the daily maintenance sweep).

Phase: live

Shared context: wwarby/claude-config, read live (never copied). Platform files: apps.md, garmin.md, web.md, macbook.md.

- Tests: `./test/run_tests.sh` (needs the Connect IQ simulator). Structural checks only: `python3 test/test_project_integrity.py`.
  In a cloud container: `bash scripts/cloud_sim/setup.sh && source /root/ciq/env.sh && python3 scripts/cloud_sim/run_tests.py <devices>` (e.g. `venu3 fenix6pro`; see `scripts/cloud_sim/README.md`).
- Website tests: `test/site.sh` (`unit`, `browser`, `live`; see `test/site/README.md`). Run `unit` and the browser tests for what you touched while working, all of it once before merging any change to the site, and `live` after the deploy. Every site bug gets a failing test first.
- Skills in `.claude/skills/`: `release-process`, `add-device-support`, `functionality-test`, `feedback-triage`. `garmin-devices`, `garmin-simulator` and `disk-hygiene` are global.
- Never ship with the debug/screenshot overrides in `source/WalkerView.mc` uncommented.
- FIT `:units` strings must be at most 15 UTF-8 bytes; longer crashes the watch on start-up.
- Keep memory use low: data fields on older watches have 32KB.
- Changelogs and store notes describe user-facing benefits only.
- Contact form: the site's "Get in touch" form (`_layouts/home.html`, `assets/site/contact.js`, strings `contact_*`/`form_*` in every `_data/i18n/*.yml`) posts to the Cloudflare Worker `walker-contact` in `contact-worker/` at `walker-api.unreasonablypopular.com`, which checks invisible Turnstile and emails walker@unreasonablypopular.com through Resend. Deploy: `cd contact-worker && npx wrangler deploy` (secrets `TURNSTILE_SECRET`, `RESEND_API_KEY`); tests: `cd contact-worker && node --test`. Details in `contact-worker/README.md`.
- Conventional commits. When a release may ship is in `release-process`. Replies to users happen in the daily maintenance sweep (`feedback-triage`). PRs here have no CI beyond Copilot's review; Pages deploys about a minute after merge.

## Website (walker.unreasonablypopular.com)

- The Cloudflare Worker `walker-site` (`cloudflare/`) builds Jekyll from the root of `master` on every push and serves it at walker.unreasonablypopular.com. `_config.yml` keeps internal files (this file, `README.md`, app source) out of the build. Local preview in a cloud container: `gem install 'jekyll:3.10.0' kramdown-parser-gfm webrick`, then `jekyll build -d <out>`.
- `_layouts/home.html` renders the home page, `_layouts/guide.html` the two guide pages (`/garmin-walk-steps/`, `/add-garmin-data-field/`), each in every language. They share `_includes/head.html`, `site-header.html`, `site-footer.html` and `watch-picker.html`. Guide text is `_data/guides/<code>.yml`, page stubs are in `guides/` (English "add" is in the root, because it reads `README.md`). A new guide needs its text and stubs in every language, a slug in `sitemap.xml`, and a footer link.
- Speed: `_includes/walker.css` is the stylesheet's source and is built into every page's `<head>`, so its URLs are absolute (`assets/site/walker.css` only republishes it). Fonts are self-hosted, cut down by `scripts/site_fonts.py`, one file per alphabet; `fonts` in `_data/languages.yml` lists what each language preloads. No third-party images, fonts or styles. Check changes with Lighthouse on mobile (98 to 100 in Dec 2026).
- Search: titles under 60 characters and descriptions 110 to 160 (45 to 110 in Japanese, Korean and Chinese). The footer's plain language links are how search engines reach the translations, so keep them as links.
- The long-form sections (setup guides, FAQ, devices, languages, changelog) are cut out of `README.md` at build time on its `<a name="...">` markers, so the README stays the single source: keep the markers (the Store description links to `/#installation` and `/#faq`).
- Languages: every watch-app language (William's ask, Dec 2026, so the site is translated although open-source apps normally aren't), working like `rainbow-yatzy-site`: a home page per language at `/<slug>/` from `index.<code>.html` stubs, English at `/`; strings in `_data/i18n/<code>.yml` with key-by-key fallback to `en.yml`; languages in `_data/languages.yml`; browser language picks it, a choice saved in localStorage `lang` wins. Machine translations: when English copy changes, update every language. A translation's `install_md` must mirror the README install section exactly (same markers in order, one `####` heading and numbered list per family, same step counts), or be deleted so that language falls back to English. `hero_scale`/`pro_scale` shrink a language's headings to fit.
- Setup guide: a "Your watch" picker shows one family's steps; families are README `####` sections after `<a name="install-<family>">`, and `_data/install_watches.yml` maps every watch to its family.
- Usage analytics: every page loads the shared cookie-free script (`https://i.unreasonablypopular.com/s.js`, source `walker-site`); events, placements and the footer opt-out are in `docs/analytics.md`, kept in step with the site. No other visitor analytics. The same script reports page errors (`data-errors`, with the early catcher first in `head.html` and `404.html`).
- Walker Pro promotion (`_includes/pro.html`, `#pro`; facts in `_data/pro.yml`, strings `pro_*`): it must read as an ad for a separate product (William, Dec 2026): framed dark card, Walker Pro's own logo, Plus Jakarta Sans, amber. Keep that separation in any later Pro marketing.
- William loves the desktop design: make phone changes inside the 860px and 560px media queries only. Toggles never change width when switched. Screenshot 360, 390, 430 and 1440 px with Playwright after any site change.
- The hero's Store rating, reviews and downloads come from `_data/store.yml`, which `release-process` refreshes from the Store's public API. JSON-LD is in `_includes/structured-data.html`.

## Disk hygiene

The generic rules, the end-of-task clean-up and the `scripts/clean.sh` contract are in the global `disk-hygiene` skill. Specific to Walker:

- Device builds go to `bin/walker-<device>.prg`, the release to `bin/walker.iq`, unit test builds to `/tmp/walker_tests_<device>.prg` (set by `test/run_tests.sh`), cloud test builds and logs to `bin/cloud-sim/` (set by `scripts/cloud_sim/run_tests.py`). No `bin2/`, `bin-pr16/` or similar.
- The Connect IQ simulator is shared by every Garmin project (`garmin-simulator` skill). Once it has quit, `scripts/clean.sh --apply` also clears its Walker debug copies.
- Website builds go to `_site`, test output to `bin/site-tests/`, test tools to `test/site/node_modules/`; `scripts/clean.sh` clears all three.
- `scripts/clean.sh --apply --scratch` also deletes untracked `scratch/` files (`--scratch` alone is still a dry run). Check the list first: `scratch/` can hold scripts that exist nowhere else. `scratch/run_settings_tests_epix2.py` is tracked and stays.
- Never delete `bin/walker.iq`, `bin/store/`, `bin/store_upload.json` or crash JSON.
- Claude's temp folders are `~/claude-tmp/walker-*`, but `walker-pro*` and `walker-apple*` belong to those repos. `scripts/clean.sh` deletes Walker's, and the build and test output in `.worktrees/*` (never the worktrees, whose `scratch/` it only lists), skipping anything written to in the last hour.
