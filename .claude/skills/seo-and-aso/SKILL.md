---
name: seo-and-aso
description: Getting William's apps found — search engine optimisation for marketing sites and App Store / Google Play / Connect IQ optimisation for listings, at every stage from naming to post-launch, and his stance on ads and paid promotion. Use when naming an app, writing or translating store text or site copy, building or auditing a marketing site, preparing a release, or when an app's downloads or search traffic disappoint.
---
<!-- shared: wwarby/claude-config skills/seo-and-aso @ 11605c7 -->

# SEO and ASO

William's apps earn nothing if nobody finds them, and he won't buy attention with ads (`CLAUDE.md` → No ads). Organic discovery is the whole growth plan, so treat it as part of every stage, not a launch chore. Technical site SEO lives in `marketing-site`; this skill is the strategy and the store side.

## At every stage

| Stage | What discovery needs |
|---|---|
| Idea | Check what people actually search for in the category (store search suggestions, competitors' titles and subtitles, Google autocomplete and "People also ask"). A good app nobody searches for needs a different angle. |
| Naming (`app-naming`) | A name that is brandable *and* leaves room for keywords in the store title. Avoid names that collide with a big brand's search results. |
| Building | Universal Links / App Links from the site into the app; a smart app banner on the site; the app's own share text links to the site. |
| Store text | Keyword research per locale before writing (below). Every free field filled. |
| Site | Live before release so it is indexed by launch day. Technical SEO and Core Web Vitals as below. |
| Release | Submit the sitemap to Google Search Console (and Bing Webmaster Tools); store listing and site link to each other. |
| After launch | Monthly in the sweep: store impressions, product-page conversion and search terms (App Store Connect analytics, Play Console acquisition), Search Console queries and Core Web Vitals. Change one thing at a time and note what moved. |

## Store listings (ASO)

- **Research keywords per locale, don't translate them.** People in Germany search with German words that are not a translation of the English ones. Ask a subagent for the terms a native speaker would search, checked against competing apps in that storefront.
- **App Store:** name (30 characters) and subtitle (30) carry the most weight; the keyword field (100 characters, comma-separated, no spaces, no plurals, nothing already in the name or subtitle, no competitor brand names) is invisible but indexed. Promotional text (170) can change without a review: use it for what's new or seasonal. Description isn't indexed by Apple, so write it to convert, not to stuff keywords. Use in-app events and custom product pages once an app has traffic.
- **Google Play:** title (30), short description (80) and full description (4000) are all indexed: work the main terms in naturally, never repeat them unnaturally (Play penalises stuffing). Feature graphic required.
- **Garmin Connect IQ:** title and description are searched; the store's text limits are in `store-release`.
- **Conversion matters as much as rank:** the first two or three screenshots and their captions sell the app (`store-screenshots`); ratings feed rank, hence the review prompt rules in `new-app`.
- Keep keywords honest: they describe what the app does. Never another app's or brand's name.

## Marketing sites (SEO)

Technical checklist in `marketing-site` (hreflang with `x-default`, canonicals, sitemap with alternates, localised titles and descriptions, structured data). On top of that:

- **Core Web Vitals as good as they can get**, judged on mobile: LCP under 2.5 s, INP under 200 ms, CLS under 0.1, and a Lighthouse performance score of 95+ as the working target. Static pages, optimised and sized images (AVIF/WebP with `width`/`height`), self-hosted fonts with `font-display: swap`, no third-party scripts beyond what the site needs.
- **Content people search for:** a page per real question or use (how-tos, comparisons, FAQs) in every language, not only a home page. Write for people first.
- **Links:** each app site links to wwarby.com and related apps; wwarby.com links back. Get listed where the audience already looks (Garmin forums, Reddit, niche directories) when it's genuinely useful, never spam.

## Paid promotion

- **No ads in apps, ever** (`CLAUDE.md`). No ad SDKs, no rewarded video, no "remove ads" purchase.
- Paid acquisition is a last resort, and William's call. If organic growth has truly stalled and the numbers say it would pay back, the acceptable form is search positioning (Apple Search Ads, Google search ads); propose it to William with the evidence rather than setting it up.
