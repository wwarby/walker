---
name: marketing-site
description: Building and maintaining an app's marketing website — hosting (Jekyll on GitHub Pages at <app>.wwarby.com; Vercel only for real web apps), Cloudflare DNS, the i18n pattern with header language picker and browser-language detection, SEO, favicons that work in Safari, the contact form (Cloudflare Worker, Turnstile, Resend to <app>@wwarby.com), store badges, links to wwarby.com and cross-marketing. Use when creating, redesigning or extending an app's site, adding a language to it, or fixing its SEO, favicon or contact form.
---
<!-- shared: wwarby/claude-config skills/marketing-site @ 11605c7 -->

# Marketing sites

The design rules (original, distinctive, on-brand, SEO-clean, Lighthouse-checked) are in `CLAUDE.md` → Standards. Design the phone layout first, with a strong first screen, and check every page at phone, tablet and desktop widths before calling it done (`visual-qa`). The brand comes from the app repo's `design/brand.md` (`new-app`). This skill is the how.

**Reference sites:** `wwarby/rainbow-yatzy-site` (Jekyll i18n, prices, store badges), `wwarby/walker-pro-site` and `wwarby/pacemaker-site` (contact Worker), `wwarby/divelore-site` (Vercel, favicons, honest-marketing rules). Clone the nearest one and change everything visual: structure can be shared, looks never are.

## Hosting

- **Marketing site (the default):** plain Jekyll, no npm build, in the public repo `wwarby/<app>-site`, served by GitHub Pages from `main` at `<app>.wwarby.com` (a `CNAME` file). Open-source apps keep the site in the app repo's `docs/`.
- **A real web app** (accounts, server logic, a dashboard), and only then: Next.js on **Vercel**, through the Vercel connector. Discuss with William before building one. Vercel rules from divelore-site and wwarby.com: keep only the latest deployment with 1-day retention; never `vercel deploy` by hand, pushes to `main` deploy; cookieless Vercel Analytics only.
- **DNS:** Cloudflare (Cloudflare connector). `<app>.wwarby.com` is a CNAME to `wwarby.github.io`, **DNS only, not proxied**, so GitHub can issue the certificate. Turn on "Enforce HTTPS" in the repo's Pages settings once the certificate exists.
- No cookies, so no cookie banner. Self-host OFL fonts.

## Languages

- Every language the app supports (`knowledge/languages.md`), translated near release (`CLAUDE.md` → Translate).
- `_data/languages.yml` lists code, hreflang, slug, name, `dir`, `enabled`; text in `_data/i18n/<code>.yml` with `{app}`-style placeholders; `scripts/new-language.sh <code>` scaffolds a language; a checker (`scripts/check-i18n.py`) catches missing keys.
- English at the root, other languages under their slug. RTL languages get `dir="rtl"`.
- **Language picker in the header**, on every page, linking to the same page in each language; a choice is saved in `localStorage.lang` and always wins. (Older sites put it in the footer: move it up when you touch them.)
- **Automatic language:** on a first visit to an English page, pick the best match from `navigator.languages`, with aliases (zh-TW→zh-Hant, zh-HK, nb/nn→no, pt→pt-BR, es-XX→es-419, iw→he, in→id), then `location.replace`. Never redirect crawlers or Lighthouse, so each language is indexed at its own URL. Copy `rainbow-yatzy-site/_includes/lang-detect.html`.
- **SEO per language:** canonical, `hreflang` alternate for every enabled language plus `x-default`, a sitemap with `xhtml:link` alternates, localised title (under 60 characters) and description (110–160), Open Graph `og:locale` in `language_TERRITORY` form, JSON-LD `MobileApplication` (with `offers`, `inLanguage`) and `FAQPage`.

## Favicons

Rendered from the app icon by a script in the repo, never hand-exported:

- `favicon.svg` where the icon allows, plus PNGs at multiples of 48 px (48, 96, 192) and a 180 px `apple-touch-icon.png`; `favicon.ico` (16/32/48) for old browsers.
- **Rounded corners** matching the app icon on the favicons, with a transparent outside. The touch icon stays square and opaque: iOS rounds it.
- **No white box in Safari:** the corners must be transparent and the artwork must carry its own background; a dark icon with a transparent background disappears on Safari's dark tab bar. Check the favicon in Safari in both light and dark mode before calling it done.
- No query-string cache busters on icon URLs.

## Contact form (support)

Every site has one, on a support or help page. It sends to the app's support address (`<app>@wwarby.com`, or `support@<domain>` for an app with its own domain).

- A Cloudflare Worker in the site repo's `contact-worker/` (`wrangler.jsonc`), on the custom domain `<app>-api.wwarby.com`. First-level on purpose: GitHub's CAA records block a Cloudflare certificate under `<app>.wwarby.com`.
- `POST /contact`, multipart. Checks an **invisible Turnstile** token, a honeypot field and a rate limit (5 a minute per IP). Sends through **Resend** to `TO_EMAIL` from `<App> website <<app>-site@wwarby.com>`, with the sender as Reply-To. Up to 5 attachments, 10 MB, extension allow-list (images, video, PDF, logs, zip).
- Vars `TO_EMAIL FROM_EMAIL ALLOWED_ORIGINS TURNSTILE_HOSTNAMES APP_NAME`; secrets `TURNSTILE_SECRET RESEND_API_KEY` (`wrangler secret put`). Tests run with Turnstile and Resend faked (`node --test`).
- Deploy with `npx wrangler deploy`, or through the Cloudflare connector with the bundle and `keep_bindings: ["secret_text"]` so secrets survive (walker-pro-site README).
- **The app's in-app support form posts to the same Worker** (`new-app` §6), with app, version, device, OS and locale, plus an optional screenshot.
- Then set up the Gmail side → `support-and-maintenance`.

## Content

- **Honest marketing:** claim only what the app does now. No fake urgency, invented reviews or download counts.
- Show the price in the visitor's currency where the store allows (`scripts/iap-prices.mjs` → `_data/prices.json`).
- Store badges (localised) and Safari's Smart App Banner appear only when `store.live` is set; until then a "coming soon" state.
- **Footer:** "More by William Warby" linking to wwarby.com, and William's live apps related to this one (same audience or domain) as cross-marketing. Unrelated apps aren't listed.
- Social image generated from `scripts/og.html`.
- Never mention AI or Claude (`CLAUDE.md`).

## Done means

Lighthouse or PageSpeed Insights clean on mobile and desktop (Core Web Vitals included), every enabled language builds with no missing keys, favicons checked in Safari, the contact form delivers a test message to `<app>@wwarby.com` and lands under the app's Gmail label.
