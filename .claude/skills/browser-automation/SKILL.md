---
name: browser-automation
description: Claude in Chrome gotchas — JS eval results blanked when they contain cookie, query-string or password data, login forms where a password-manager popup locks the tab, back-navigation that fails, proving a bfcache restore, verifying saved forms, and popup windows that can't be driven. Use when a browser eval comes back empty or blocked, when filling a login form, or when a browser action fails for no obvious reason.
---
<!-- shared: wwarby/claude-config skills/browser-automation @ 11605c7 -->

# Browser automation

Which browser, cookie banners and closing tabs are in `~/.claude/CLAUDE.md`.

## Eval results get blanked

Claude in Chrome's `javascript_tool` blanks results that look sensitive. A result containing cookie or query-string data, or JWT-looking strings, comes back as `[BLOCKED: Cookie/query string data]` or a bare `{}`. A key named `password` comes back as `[BLOCKED: Sensitive key]`.

- Return derived values only: booleans, counts, lengths, key names, comparisons (`buildId === "<expected>"`), under neutral keys (`{ p: input.value.length }`). Never a raw href, cookie value or decoded token.
- An `async` IIFE can come back empty. Use top-level `await` and end the snippet on the expression you want.

## Login forms

**A password-manager popup locks the tab.** Clicking or typing in an email or password field lets an extension inject its inline popup; from then on every action on the tab fails with `Cannot access a chrome-extension:// URL of different extension`, sometimes a step or two later. Escape doesn't recover it: close the tab and open a new one.

Avoid it by filling fields without focusing them, from `javascript_tool`: `Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, v)`, then `input.dispatchEvent(new Event("input", { bubbles: true }))`. This works for React controlled inputs and react-hook-form. Never type William's real passwords: ask him to sign in.

## Navigation and verification

- **`navigate` with `url: "back"` can fail** with `Cannot find a next page in history` even when `history.length` > 1. Call `history.back()` from `javascript_tool` and wait.
- **Proving a bfcache restore:** set `window.__marker = 1` before leaving. If it is still there after going back, the page came from bfcache (`performance.getEntriesByType("navigation")[0].type` is `back_forward` either way). A dev server's hot-reload socket usually keeps pages out of bfcache, so test a production build.
- **Verify a saved form with a screenshot after a reload**, once the page has rendered, not with `find` alone: look for the success toast or a validation error.
- A popup that opens as a separate window (for example a third-party login) can't be seen or driven. Ask William to complete it, then poll the main tab.
