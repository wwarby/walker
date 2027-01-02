// Every page, in every language, at every width: nothing broken, nothing sticking out, readable by everyone, and still
// useful when a script, a font or another site lets it down.
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, open, overflow, settled, ORIGIN } from "./site.mjs";
import { BUILT, addressOf, languages } from "../source.mjs";

// Every address in the sitemap, so a new page is tested without a change here
const addresses = [...readFileSync(join(BUILT, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const languageOf = (path) => languages.find((l) => path.startsWith(`/${l.code}/`))?.code ?? "en";
const speaking = (page, path) => page.addInitScript((lang) => { try { localStorage.setItem("lang", lang); } catch { /* turned off */ } }, languageOf(path));
const WIDTHS = [320, 360, 390, 430, 561, 768, 861, 881, 1024, 1280, 1920];
const GUIDE_WIDTHS = [320, 390, 768, 881, 1280]; // the same bar and footer as the home page, and little else that could stick out
const isHome = (path) => path === addressOf(languageOf(path));

for (const path of addresses) {
  test(`${path} fits every width, with nothing cut off or sticking out @once`, async ({ page }) => {
    await speaking(page, path);
    await page.goto(path);
    await settled(page);
    await page.locator("details").evaluateAll((all) => all.forEach((d) => { d.open = true; }));
    for (const width of isHome(path) ? WIDTHS : GUIDE_WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await settled(page);
      expect(await overflow(page), `${width} wide`).toEqual({ by: 0, what: [] });
      const cut = await page.locator(".btn, .pill, .toggle, .nav-links a, .stat, .card, .lang").evaluateAll((all) => all.filter((el) => el.offsetParent && (el.scrollWidth > el.clientWidth + 1)).map((el) => el.textContent.trim().slice(0, 40)));
      expect(cut, `words wider than their box, ${width} wide`).toEqual([]);
      const bar = await page.locator(".nav-inner").evaluate((el) => {
        const boxes = [...el.children].filter((c) => c.offsetParent && getComputedStyle(c).position !== "absolute").map((c) => c.getBoundingClientRect()).sort((a, b) => a.left - b.left);
        return boxes.every((b, i) => b.height <= el.clientHeight && (!i || b.left >= boxes[i - 1].right - 1));
      });
      expect(bar, `the bar at the top, ${width} wide`).toBe(true);
    }
  });
}

for (const path of ["/", "/de/", "/ar/", "/th/", "/zh-hant/", "/garmin-walk-steps/", "/he/garmin-walk-steps/", "/add-garmin-data-field/", "/fr/add-garmin-data-field/"]) {
  test(`${path} loads clean and fits the screen`, async ({ page }) => {
    await speaking(page, path);
    await page.goto(path);
    await expect(page.locator('[data-watch] [data-v="timer"]').first()).not.toHaveText("23:31", { timeout: 10_000 }); // walker.js is running
    await settled(page);
    await expect(page.locator("h1")).toBeVisible();
    expect(await overflow(page)).toEqual({ by: 0, what: [] });
  });
}

test("every picture on the page arrives", async ({ page }) => {
  await open(page);
  for (const picture of await page.locator("main img, header img, footer img").all()) {
    if (!(await picture.evaluate((img) => img.src.startsWith(location.origin)))) continue;
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((img) => img.complete && img.naturalWidth > 0), await picture.getAttribute("src")).toBe(true);
  }
});

for (const path of ["/", "/ar/", "/ja/", "/garmin-walk-steps/", "/add-garmin-data-field/", "/404.html"]) {
  for (const width of [390, 1440]) {
    test(`${path} can be read and used by everyone, ${width} wide @once`, async ({ page, seen }) => {
      await page.setViewportSize({ width, height: 900 });
      await speaking(page, path);
      await page.goto(path);
      if (path !== "/404.html") {
        // Everything that opens, open; everything that moves, still
        await page.locator("details").evaluateAll((all) => all.forEach((d) => { d.open = true; }));
        if (isHome(path)) {
          await page.locator('[data-toggle="paused"]').click();
          await page.locator("#contact-send").click();
          await expect(page.locator("#contact-error")).toBeVisible();
        }
      }
      await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; }" });
      await settled(page);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0, 3).map((n) => n.target).join(" | ")}`)).toEqual([]);
      seen.problems = seen.problems.filter((p) => !p.startsWith("404 "));
    });
  }
}

test("a guide's menu leads back to the home page's sections, and its picker shows and remembers the same steps", async ({ page }) => {
  await open(page, "/add-garmin-data-field/");
  await page.locator("#guide-watch").selectOption("Venu 3");
  await expect(page.locator("[data-guide-family]:visible")).toHaveAttribute("data-guide-family", "press-a");
  const button = page.locator("[data-nav-menu]");
  if (await button.isVisible()) await button.click();
  await page.locator('.nav-links a[href$="#devices"]').click();
  await page.waitForURL(`${ORIGIN}/#devices`);
  await expect(page.locator("#guide-watch")).toHaveValue("Venu 3");
  await expect(page.locator("#contact-watch")).toHaveValue("Venu 3");
});

test("an address that doesn't exist gets a way back", async ({ page, seen }) => {
  const response = await page.goto("/nothing/here");
  expect(response.status()).toBe(404);
  await expect(page.locator("h1")).toBeVisible();
  seen.problems = seen.problems.filter((p) => !p.startsWith("404 https://walker.unreasonablypopular.com/nothing"));
  await page.locator('a[href="/"]').click();
  await expect(page.locator("#guide-watch")).toBeAttached();
});

// ---------- When something lets the page down ----------

test.describe("with no scripts at all", () => {
  test.use({ javaScriptEnabled: false });
  test("everything there is to read can be read, and nothing is offered that can't work", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("#installation ol > li").nth(5)).toBeVisible();
    await expect(page.locator("[data-family] li").first()).toBeVisible();
    await expect(page.locator("#contact")).toContainText("Contact Developer");
    for (const needsScript of ["#contact-send", ".toggles", "[data-device-search]", "[data-lang-menu]", "[data-langs-pause]", "[data-nav-menu]", "[data-analytics-opt-out]"]) {
      await expect(page.locator(needsScript).first(), needsScript).toBeHidden();
    }
    expect((await page.locator("main").boundingBox()).width).toBeLessThanOrEqual(page.viewportSize().width);
  });
});

test("nothing from another site is needed: with all of them down, the page works", async ({ page }) => {
  await page.route((url) => url.origin !== ORIGIN, (route) => route.abort());
  await open(page);
  await page.locator('[data-toggle="miles"]').click();
  await expect(page.locator('.watch--hero [data-v="dist"]')).toHaveText(/mi$/);
  await page.locator("#guide-watch").selectOption("Venu 3");
  await expect(page.locator(".guide-result")).toContainText("Venu 3");
  // Nobody is counting, so there's nothing to turn off
  await expect(page.locator("[data-analytics-opt-out]")).toBeHidden();
});

test("other sites that never answer don't hold the page up", async ({ page }) => {
  await page.route((url) => url.origin !== ORIGIN && url.host !== "i.unreasonablypopular.com", () => {});
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator("#guide-watch")).toBeAttached();
  await expect(page.locator("h1")).toBeVisible();
});

test.describe("with cookies and storage turned off", () => {
  test.use({ storage: "blocked" });
  test("everything still works, it just isn't remembered", async ({ page }) => {
    await open(page);
    await page.locator("#guide-watch").selectOption("Venu 3");
    await expect(page.locator("[data-guide-family]:visible")).toHaveCount(1);
    await page.locator("[data-analytics-opt-out]").click();
    await page.locator("header [data-lang-menu]").selectOption({ label: "Français" });
    await page.waitForURL("**/fr/");
    await expect(page.locator("#guide-watch")).toBeAttached();
  });
});

for (const path of ["/", "/de/", "/ar/", "/garmin-walk-steps/", "/add-garmin-data-field/"]) {
  test(`${path} stays still while it loads @once`, async ({ page }) => {
    await speaking(page, path);
    await page.addInitScript(() => {
      window.moved = [];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.moved.push({ by: e.value, what: e.sources.map((s) => s.node?.id || s.node?.className?.toString() || s.node?.nodeName) });
      }).observe({ type: "layout-shift", buffered: true });
    });
    // Scripts and fonts late, as on a slow connection: whatever they change shows as movement
    await page.route(/\.(js|woff2)(\?|$)/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.fallback();
    });
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("about:blank");
      await page.goto(path);
      await settled(page);
      await page.waitForTimeout(300);
      const moved = await page.evaluate(() => window.moved);
      // Google calls 0.1 good. The fonts swapping in, held back here, move a line or two
      expect(moved.reduce((sum, m) => sum + m.by, 0), `${width} wide: ${JSON.stringify(moved)}`).toBeLessThan(0.05);
    }
  });
}

test("changing language doesn't lose anyone: every language's page leads to every other @once", async ({ page }) => {
  await open(page);
  const addresses = await page.locator("header [data-lang-menu] option").evaluateAll((all) => all.map((o) => o.value));
  expect(addresses).toEqual(languages.map((l) => addressOf(l.code)));
});
