# Website usage analytics (walker.unreasonablypopular.com)

The site sends anonymous, cookie-free usage events to the shared `usage-analytics` Worker (`https://i.unreasonablypopular.com/s.js`, source `walker-site`). Design and privacy rules: `wwarby/claude-config` → `skills/app-telemetry/references/usage-analytics.md`; integration and queries: `wwarby/usage-analytics` README.

The watch app sends nothing (Connect IQ apps are out of scope for usage analytics).

| Event | When it fires | Properties |
| --- | --- | --- |
| `page_view` | Every page load (all languages, `/404.html`) | `path`, `title`, `w` (width class); referrer host and UTM added by the script |
| `page_leave` | Page hidden or closed | `path`, `scroll` (0/25/50/75/100 bucket); visible time in `duration_ms` |
| `store_click` | Any link to `apps.garmin.com` (Walker or Walker Pro) | `store` (`garmin`), `placement`: `nav`, `hero`, `hero-rating`, `cta`, `cta-pro`, `guide-cta` (the guide pages), or the section id (`pro`, `installation`, `contact`, …) |
| `outbound_click` | Any other external link | `host` |
| `support_click` | A `mailto:` link | `via` (`email`), `placement` |
| `form_submit` | The "Get in touch" form gets an answer (`assets/site/contact.js`) | `form` (`contact`), `outcome` (`sent`, `captcha`, `too_big`, `rate`, `invalid`, `offline`, `failed`) |
| `not_found` | The 404 page loads | `path` |

Opt-out: the footer's privacy note (`#privacy`, strings `privacy_*`) has a "Don't count my visits" link (`data-analytics-opt-out`), which sets one localStorage flag; `assets/site/walker.js` swaps it for "Count them again". The script also sends nothing with Global Privacy Control, on localhost or non-https, or under automation.

Garmin store links carry no campaign tags: the rollout tags App Store (`ct=`, `pt=`) and Play (`utm_`) links only, and the site has neither.
