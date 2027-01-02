# Walker contact form Worker

The **Get in touch** form in the Support section of walker.unreasonablypopular.com (`_layouts/home.html`, `assets/site/contact.js`)
posts to this Cloudflare Worker, `walker-contact`, served at `https://walker-api.unreasonablypopular.com/contact`. It checks the
form's invisible Cloudflare Turnstile token (run when Send is pressed), then emails the message and up to 5
attachments (10 MB in all, images, video, PDF, logs, FIT/GPX/TCX and zip only) to hello@unreasonablypopular.com through Resend,
from `Walker website <hello@unreasonablypopular.com>`, with the sender's address as Reply-To. It also has a honeypot field
(`website`) and allows 5 messages a minute per IP address. Name and watch are optional; email and message are required.

Replies are JSON, `{ ok: true }` or `{ ok: false, error }` with `error` one of `captcha`, `invalid`, `too_big`, `rate`,
`failed`. The page turns those codes into text in the visitor's language, so the Worker never sends words to people.

## Configuration

`wrangler.jsonc`: vars `APP_NAME`, `TO_EMAIL`, `FROM_EMAIL`, `ALLOWED_ORIGINS` (`https://walker.unreasonablypopular.com`),
`TURNSTILE_HOSTNAMES` (`walker.unreasonablypopular.com`); rate-limit binding `LIMITER` (namespace `1101`, 5 per 60 s); custom
domain `walker-api.unreasonablypopular.com` (first-level on purpose: walker.unreasonablypopular.com is a CNAME to GitHub Pages, whose CAA records
block a Cloudflare certificate under it). Two secrets, never in the repo:

- `TURNSTILE_SECRET`: the secret key of the invisible Turnstile widget "Walker contact form" (hostname
  `walker.unreasonablypopular.com`), whose site key is `SITE_KEY` in `assets/site/contact.js`.
- `RESEND_API_KEY`: a Resend key with sending access for wwarby.com.

On `localhost` the page uses Turnstile's always-pass test key, so the form can be tried against a local build.

## Deploy

`npx wrangler deploy` in this folder (needs `npx wrangler login` or a `CLOUDFLARE_API_TOKEN`). Set the secrets once
with `npx wrangler secret put TURNSTILE_SECRET` and `npx wrangler secret put RESEND_API_KEY`; they survive deploys.

Without Wrangler credentials, deploy through the Cloudflare API: bundle with
`npx wrangler deploy --dry-run --minify --outdir ../scratch/worker`, then
`PUT /accounts/{id}/workers/scripts/walker-contact` with the bundle as `index.js` (ES module) and metadata listing the
bindings in `wrangler.jsonc` plus `"keep_bindings": ["secret_text"]`, so the secrets survive.

## Tests

`node --test` in this folder: `contact.test.mjs`, with Turnstile, Resend and the rate limiter faked. No dependencies.
