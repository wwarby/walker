---
name: visual-qa
description: Looking at what you built before calling it done — running apps in simulators and emulators, and marketing sites in a browser at phone, tablet and desktop sizes, screenshotting every screen, comparing against the mock-ups and fixing what looks weak (touching or overlapping elements, scroll glitches, clipped text, a dull mobile first screen). Use after any UI or site change, before a release, and whenever a design is implemented from a mock-up.
---
<!-- shared: wwarby/claude-config skills/visual-qa @ 11605c7 -->

# Visual QA

Automated tests prove behaviour; they don't notice a button touching a card, a header that judders on scroll, or a landing page that is just the desktop layout squeezed onto a phone. William has caught all of these. So **every UI or site change ends with you looking at it**, critically, the way a picky designer would, and fixing what you find before saying it's done. This is in addition to the automated tests, never instead of them.

## The loop

1. Run the real thing (below) and screenshot every screen or page you touched, in each size and state listed.
2. Look at each screenshot properly (open the image, zoom on the details). If there's a mock-up, put it beside the screenshot and list every difference: spacing, sizes, weights, colours, alignment, corner radii, shadows.
3. Go through the checklist. Write down each defect.
4. Fix, re-shoot, look again. Repeat until the list is empty. Say in the PR what you checked and at which sizes.

Ask yourself honestly: would this look at home in the App Store's featured section, or beside the best site in its category? If it looks merely acceptable, improve it.

## Checklist

- **Spacing:** nothing touches or overlaps that shouldn't; consistent padding and gaps; aligned edges; tap targets at least 44 pt (iOS) / 48 dp (Android / web).
- **Text:** nothing clipped, truncated or wrapping badly, including the longest language (German, Finnish) and right-to-left (Arabic, Hebrew) once translated, and the largest Dynamic Type size.
- **Scrolling:** scroll every scrollable screen and screenshot mid-scroll and at the end: sticky headers and tab bars don't cover content, nothing jumps, no gaps or wrong backgrounds on overscroll, the last item clears the home indicator.
- **Device edges:** safe areas, notch and Dynamic Island, the keyboard never covers the field being typed in, landscape if supported.
- **Modes and states:** light and dark; empty, loading, error and full states; first launch.
- **Images:** sharp, never stretched; icons consistent in weight and size.
- **Motion:** transitions are smooth and short; nothing flickers on launch.

## Apps

Simulators and emulators run on the MacBook (Remote Control). Shoot at least the smallest and the largest current iPhone, an iPad if supported, the Apple Watch sizes for watch apps, Android phone and tablet emulators for Android, and each Garmin screen shape the app supports (`garmin-simulator`). Drive the app through its UI-test target or launch arguments so the run is repeatable, and keep screenshots in `scratch/`, never committed. Where the platform makes it cheap, pin key screens with snapshot tests (pointfreeco `swift-snapshot-testing`, Compose screenshot tests) so a visual regression fails CI.

## Marketing sites

Check in the cloud with the pre-installed Playwright (`deviceScaleFactor: 2` for screenshots you study). Widths: 360, 390 and 430 (phones), 768 and 1024 (tablet), 1280, 1440 and 1920 (desktop), in both orientations for tablets. For each page shoot the first viewport and the full page.

- **Design for the phone first**, then the desktop. A mobile layout is its own composition, not the desktop one shrunk: rethink order, image crops, type sizes and what goes first.
- **Above the fold on a phone** (the first 390×700 or so) must show what the app is, a strong visual of it, and the store badge or main call to action. A big headline over empty space, or a hero image that only makes sense wide, fails.
- No horizontal scrolling at any width (`document.documentElement.scrollWidth <= innerWidth`); body text at least 16 px on phones; the header and language picker work with a thumb.
- Check the site in Safari's engine too (Playwright WebKit), since most of the audience is on iPhones.
- Lighthouse mobile scores and Core Web Vitals per `seo-and-aso`.
