# Website tests

Tests for walker.unreasonablypopular.com. They build the site and test that build, so they need no network beyond installing tools.

```
test/site.sh                     builds the site, then everything (about ten minutes on four cores)
test/site.sh unit                no browsers (about twenty seconds)
test/site.sh browser [options]   options go to Playwright: --project=iphone -g "menu"
test/site.sh live                the live site, read only: no message is sent and no visit counted
```

- `unit/source.test.mjs`: the data the pages are built from. Every language has every string, link, tag and placeholder; the guides and setup steps match English; every watch in the README is in the picker once.
- `unit/built-site.test.mjs`: every built page. Valid HTML, no broken link, anchor, picture or font, canonical and hreflang links that agree, structured data that parses, titles and descriptions of the right length, nothing internal published, errors reported.
- `unit/contact.test.mjs`: the contact form and its Worker allow the same things. The Worker's own tests in `contact-worker/` run with these.
- `browser/`: `contact`, `language`, `sections` (menus, live watch, setup guide, watch search) and `pages` (every page at every width, accessibility with axe, no scripts, no storage, other sites down, layout shift).
- `browser/live.spec.mjs`: the live site, its usage script, spam check and Worker.

Projects: `chrome` (also stands for Edge, Opera, Brave), `firefox`, `safari`, `iphone`, `android`, `ipad`. A test marked `@once` runs in Chrome only, because no browser would answer it differently.

`browser/site.mjs` serves `_site` at the site's real address and stands in for everything outside it. The contact form talks to the real Worker code on this computer, with email and Turnstile faked. After every test it checks for script errors, missing files and calls to other sites, so a test that expects one takes it off `seen.problems`. New pages are picked up from the sitemap.
