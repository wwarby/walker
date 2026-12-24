// The parts of the home page people press: the menus, the live watch, the setup guide, the watch search and the rest.
import { test, expect, open } from "./site.mjs";
import { devices, guideFamilies, installGuide, watchFamilies, watches } from "../source.mjs";

const isPhoneMenu = (page) => page.locator("[data-nav-menu]").isVisible();

// ---------- Getting around ----------

test("every link in the menu goes to its section, clear of the bar at the top", async ({ page }) => {
  await open(page);
  const links = await page.locator(".nav-links a").evaluateAll((all) => all.map((a) => a.getAttribute("href")));
  expect(links.length).toBeGreaterThan(5);
  for (const href of links) {
    if (await isPhoneMenu(page)) await page.locator("[data-nav-menu]").click();
    await page.locator(`.nav-links a[href="${href}"]`).click();
    if (await isPhoneMenu(page)) await expect(page.locator(".nav-links")).toBeHidden();
    // Pictures arriving on the way there mustn't leave them somewhere else
    await expect.poll(() => page.locator(href).evaluate((el) => {
      const bar = document.querySelector("[data-nav]").getBoundingClientRect().bottom;
      const top = el.getBoundingClientRect().top;
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
      return atEnd || (top >= -2 && top <= bar + 40);
    }), href).toBe(true);
  }
});

test("the phone menu opens, moves the keyboard into it, and closes every way people try", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page);
  const button = page.locator("[data-nav-menu]"), links = page.locator(".nav-links");
  await expect(links).toBeHidden();
  await button.click();
  await expect(links).toBeVisible();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(links.locator("a").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(links).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await button.click();
  await expect(links).toBeHidden();
  await button.click();
  await page.mouse.click(195, 680);
  await expect(links).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");
});

test("a menu left open on a phone doesn't stay open on a wider screen @once", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await open(page);
  await page.locator("[data-nav-menu]").click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator("[data-nav-menu]")).toBeHidden();
  await expect(page.locator("[data-nav]")).not.toHaveClass(/is-open/);
  await expect(page.locator(".nav-links a").first()).toBeVisible();
  await page.setViewportSize({ width: 800, height: 700 });
  await expect(page.locator(".nav-links")).toBeHidden();
});

test("the bar at the top gets its background once the page moves", async ({ page }) => {
  await open(page);
  await expect(page.locator("[data-nav]")).not.toHaveClass(/is-scrolled/);
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }));
  await expect(page.locator("[data-nav]")).toHaveClass(/is-scrolled/);
});

test("the first Tab offers to skip the menu", async ({ page, browserName, isMobile }) => {
  test.skip(browserName === "webkit" || isMobile, "Safari's Tab only goes to links when a setting is on, and phones have no Tab");
  await open(page);
  await page.keyboard.press("Tab");
  const skip = page.locator(".skip");
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator(await skip.getAttribute("href"))).toBeInViewport();
});

// ---------- The live watch ----------

const shown = (page, value, watch = ".watch--explore") => page.locator(`${watch} [data-v="${value}"]`);

test("the watch walks: time, steps and distance go up, and pausing stops them", async ({ page }) => {
  await page.clock.install();
  await open(page);
  const read = async () => ({ timer: await shown(page, "timer").textContent(), steps: Number(await shown(page, "steps").textContent()), distance: parseFloat(await shown(page, "dist").textContent()) });
  const seconds = (t) => t.split(":").reduce((sum, n) => sum * 60 + Number(n), 0);
  const start = await read();
  await page.clock.runFor(60_000);
  const later = await read();
  expect(seconds(later.timer) - seconds(start.timer)).toBeGreaterThanOrEqual(59);
  expect(later.steps - start.steps).toBeGreaterThan(90);
  expect(later.distance).toBeGreaterThan(start.distance);
  expect(await shown(page, "timer", ".watch--hero").textContent()).toBe(later.timer);
  const demo = page.locator('[data-toggle="paused"]');
  await demo.click();
  await expect(demo).toHaveAttribute("aria-pressed", "true");
  const paused = await read();
  await page.clock.runFor(10_000);
  expect(await read()).toEqual(paused);
  await demo.click();
  await page.clock.runFor(5_000);
  expect((await read()).steps).toBeGreaterThan(paused.steps);
});

test("an hour on the page and every number still fits what a watch would say", async ({ page }) => {
  await page.clock.install();
  await open(page);
  await page.clock.runFor(3_600_000);
  await expect(shown(page, "timer")).toHaveText(/^(?:\d{1,2}|1:[0-5]\d):[0-5]\d$/);
  await expect(shown(page, "pace")).toHaveText(/^1[1-3]:[0-5]\d$/);
  await expect(shown(page, "avg")).toHaveText(/^1[1-3]:[0-5]\d\/km$/);
  await expect(shown(page, "hr")).toHaveText(/^1[01]\d$/);
  expect(Number(await shown(page, "goal").getAttribute("width"))).toBeLessThanOrEqual(260);
});

test("the settings change both watches: miles, a white background and the heart rate zone", async ({ page }) => {
  await open(page);
  const toggle = (key) => page.locator(`[data-toggle="${key}"]`);
  await toggle("paused").click();
  const km = parseFloat(await shown(page, "dist").textContent());
  await toggle("miles").click();
  await expect(shown(page, "dist")).toHaveText(/mi$/);
  await expect(shown(page, "avg")).toHaveText(/\/mi$/);
  expect(parseFloat(await shown(page, "dist").textContent())).toBeCloseTo(km / 1.609344, 1);
  await toggle("miles").click();
  await expect(shown(page, "dist")).toHaveText(/km$/);
  for (const [key, css] of [["light", /is-light/], ["zone", /is-zone/]]) {
    const width = (await toggle(key).boundingBox()).width;
    await toggle(key).click();
    await expect(toggle(key)).toHaveAttribute("aria-pressed", "true");
    await expect(toggle(key).locator(".toggle-v")).toHaveText(await toggle(key).locator(".toggle-v").getAttribute("data-on"));
    for (const watch of [".watch--hero", ".watch--explore"]) await expect(page.locator(watch)).toHaveClass(css);
    expect((await toggle(key).boundingBox()).width).toBeCloseTo(width, 0);
    await toggle(key).click();
    await expect(page.locator(".watch--explore")).not.toHaveClass(css);
  }
});

test("each part of the screen lights up when its line is pressed, and the tour stops for them", async ({ page }) => {
  await page.clock.install();
  await open(page);
  const lines = page.locator("[data-explore] button");
  await expect(lines).toHaveCount(9);
  for (let i = 0; i < 9; i++) {
    await lines.nth(i).click();
    const region = await lines.nth(i).getAttribute("data-region");
    await expect(lines.nth(i)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-explore] [aria-pressed=true]")).toHaveCount(1);
    await expect(page.locator(".watch--explore .is-on")).toHaveAttribute("data-r", region);
  }
  await page.clock.runFor(20_000);
  await expect(lines.nth(8)).toHaveAttribute("aria-pressed", "true");
});

test("left alone, the tour goes round the screen by itself", async ({ page }) => {
  await open(page);
  await page.locator("[data-explore]").scrollIntoViewIfNeeded();
  await page.mouse.move(2, 200);
  await expect(page.locator("[data-explore] button").nth(1)).toHaveAttribute("aria-pressed", "true");
});

test.describe("with less motion asked for", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("the watch waits until it's asked to walk", async ({ page }) => {
    await page.clock.install();
    await open(page);
    const demo = page.locator('[data-toggle="paused"]');
    await expect(demo).toHaveAttribute("aria-pressed", "true");
    await expect(demo.locator(".toggle-v")).toHaveText("Paused");
    const before = await shown(page, "timer").textContent();
    await page.clock.runFor(5_000);
    expect(await shown(page, "timer").textContent()).toBe(before);
    await demo.click();
    await page.clock.runFor(5_000);
    expect(await shown(page, "timer").textContent()).not.toBe(before);
    await expect(page.locator("[data-explore] button").first()).toHaveAttribute("aria-pressed", "true");
  });
});

// ---------- The setup guide ----------

const picker = (page) => page.locator("#guide-watch");
const openGuides = (page) => page.locator("[data-guide-family]:visible");

test("picking a watch shows its steps and nobody else's, and it's remembered", async ({ page }) => {
  await open(page);
  await expect(openGuides(page)).toHaveCount(Object.keys(watchFamilies).length);
  await picker(page).selectOption("Venu 3");
  await expect(openGuides(page)).toHaveCount(1);
  await expect(openGuides(page)).toHaveAttribute("data-guide-family", "press-a");
  await expect(openGuides(page).locator("ol > li").first()).toBeVisible();
  await expect(page.locator(".guide-result")).toHaveText("These are the steps for your Venu 3.");
  await page.reload();
  await expect(picker(page)).toHaveValue("Venu 3");
  await expect(openGuides(page)).toHaveCount(1);
  await picker(page).selectOption("");
  await expect(openGuides(page)).toHaveCount(Object.keys(watchFamilies).length);
  await page.reload();
  await expect(picker(page)).toHaveValue("");
});

test("every watch leads to the steps written for it @once", async ({ page }) => {
  await open(page);
  const options = await picker(page).locator("option").evaluateAll((all) => all.map((o) => o.value).filter(Boolean));
  expect(options.sort()).toEqual([...watches].sort());
  const wrong = await page.evaluate((families) => {
    const select = document.querySelector("#guide-watch"), wrong = [];
    for (const [family, names] of Object.entries(families)) for (const name of names) {
      select.value = name;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      const visible = [...document.querySelectorAll(".guide-family")].filter((d) => !d.hidden);
      if (visible.length !== 1 || visible[0].dataset.guideFamily !== family || !visible[0].open || !visible[0].querySelectorAll("ol > li").length) wrong.push(name);
    }
    return wrong;
  }, watchFamilies);
  expect(wrong).toEqual([]);
});

test("every old link into the setup guide opens the right steps", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("walker.watch", "Venu 3"));
  await open(page);
  for (const { anchors, steps } of guideFamilies(installGuide)) {
    for (const anchor of anchors) {
      await page.evaluate((a) => { location.hash = a; }, anchor);
      const family = page.locator(`.guide-family:has(#${anchor}), #${anchor}.guide-family`);
      await expect(family, anchor).toBeVisible();
      await expect(family, anchor).toHaveAttribute("open", "");
      await expect(family.locator("ol > li"), anchor).toHaveCount(steps);
      await expect(family.locator("summary"), anchor).toBeInViewport();
    }
  }
});

test("a link into the setup guide works from a cold start, even for someone with another watch, and a mangled one does no harm", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("walker.watch", "Venu 3"); } catch { /* about:blank has none */ } });
  await open(page, "/#install-va4");
  const steps = page.locator("#install-va4").locator("xpath=ancestor-or-self::details");
  await expect(steps).toBeVisible();
  await expect(steps).toHaveAttribute("open", "");
  await page.goto("about:blank");
  await open(page, "/#50%-off-%E0%A4%A");
  await expect(page.locator("h1")).toBeVisible();
});

test("a remembered watch that's no longer listed is forgotten quietly", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("walker.watch", "fēnix 99"));
  await open(page);
  await expect(picker(page)).toHaveValue("");
  await expect(openGuides(page)).toHaveCount(Object.keys(watchFamilies).length);
});

// ---------- Is my watch supported? ----------

const search = (page) => page.locator("[data-device-search]");
const found = (page) => page.locator("[data-family]:visible li:visible");

test("the search finds a watch however it's typed", async ({ page }) => {
  await open(page);
  for (const [typed, family, model] of [["fenix 7", "fēnix", "7"], ["FĒNIX 7", "fēnix", "7"], ["  venu   3 ", "Venu", "3"], ["vivoactive", "vívoactive", "5"], ["forerunner 965", "Forerunner", "965"], ["965", "Forerunner", "965"], ["epix pro", "epix", "epix Pro"], ["fenix7", "fēnix", "7"], ["venu3s", "Venu", "3S"], ["fr965", "Forerunner", "965"], ["garmin fenix 8", "fēnix", "8"], ["7 fenix", "fēnix", "7"]]) {
    await search(page).fill(typed);
    await expect(page.locator(`[data-family="${family}"] li:visible`).filter({ hasText: model }).first(), typed).toBeVisible();
    await expect(page.locator("[data-devices-empty]"), typed).toBeHidden();
    await expect(found(page), typed).not.toHaveCount(devices.reduce((n, d) => n + d.models.length, 0));
  }
});

test("every supported watch is found by its own name @once", async ({ page }) => {
  await open(page);
  const lost = await page.evaluate(() => {
    const box = document.querySelector("[data-device-search]"), lost = [];
    for (const family of document.querySelectorAll("[data-family]")) for (const li of family.querySelectorAll("li")) {
      for (const typed of [`${family.dataset.family} ${li.textContent}`, li.textContent]) {
        box.value = typed;
        box.dispatchEvent(new Event("input", { bubbles: true }));
        if (li.hidden || family.hidden) lost.push(typed);
      }
    }
    return lost;
  });
  expect(lost).toEqual([]);
});

test("a watch that isn't there gets an answer, and clearing the search brings them all back", async ({ page }) => {
  await open(page);
  const before = await found(page).count();
  for (const typed of ["Apple Watch", "fenix 4", "(((", "\\", "é"]) {
    await search(page).fill(typed);
    if (/[a-z]{3}/i.test(typed)) await expect(page.locator("[data-devices-empty]"), typed).toBeVisible();
  }
  await search(page).fill("fenix 4");
  await expect(found(page)).toHaveCount(0);
  await expect(page.locator("[data-devices-empty] a")).toHaveAttribute("href", "#contact");
  await search(page).fill("");
  await expect(page.locator("[data-devices-empty]")).toBeHidden();
  await expect(found(page)).toHaveCount(before);
});

test("on a phone the list is folded until it's asked for, or searched", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page);
  const more = page.locator(".devices-more");
  const total = devices.reduce((n, d) => n + d.models.length, 0);
  await expect(more).toHaveText(new RegExp(String(total)));
  expect(await found(page).count()).toBeLessThan(total);
  await search(page).fill("vivoactive 6");
  await expect(found(page)).toHaveCount(1);
  await expect(more).toBeHidden();
  await search(page).fill("");
  await expect(more).toBeVisible();
  await more.click();
  await expect(found(page)).toHaveCount(total);
  await expect(more).toBeHidden();
});

// ---------- Everything else that opens, closes or stops ----------

test("questions and earlier releases open and close", async ({ page }) => {
  await open(page);
  for (const box of [page.locator("#faq details").first(), page.locator("#changelog details").first()]) {
    const inside = box.locator("summary + *");
    await expect(inside).toBeHidden();
    await box.locator("summary").click();
    await expect(inside).toBeVisible();
    await box.locator("summary").click();
    await expect(inside).toBeHidden();
  }
});

test("the languages passing by can be stopped and started", async ({ page }) => {
  await open(page);
  const button = page.locator("[data-langs-pause]");
  const running = () => page.locator(".langs-track").evaluate((el) => getComputedStyle(el).animationPlayState);
  await expect(button).toHaveText("Pause");
  await button.click();
  await expect(button).toHaveText("Play");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  expect(await running()).toBe("paused");
  await button.click();
  await expect(button).toHaveText("Pause");
  await page.locator("h1").click({ force: true });
  await page.evaluate(() => document.activeElement.blur());
  await expect.poll(running).toBe("running");
});

test("not being counted can be chosen, undone, and is remembered", async ({ page }) => {
  await open(page);
  const out = page.locator("[data-privacy] [data-analytics-opt-out]"), back = page.locator("[data-privacy] [data-analytics-opt-in]");
  await expect(out).toBeVisible();
  await expect(back).toBeHidden();
  const before = await page.evaluate(() => scrollY);
  await out.click();
  await expect(out).toBeHidden();
  await expect(back).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  expect(await page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(before);
  await page.reload();
  await expect(back).toBeVisible();
  await back.click();
  await expect(out).toBeVisible();
});

test("every Store button goes to the Store, in a tab of its own", async ({ page }) => {
  await open(page);
  const links = await page.locator('a[href^="https://apps.garmin.com/"][data-placement]').evaluateAll((all) => all.map((a) => [a.dataset.placement, a.target, a.href]));
  expect(links.map(([place]) => place).sort()).toEqual(expect.arrayContaining(["cta", "cta-pro", "hero", "hero-rating", "nav"]));
  for (const [place, target, href] of links) {
    expect(target, place).toBe("_blank");
    expect(href, place).toMatch(place.includes("pro") ? /235882d0-85ab-4278-a907-8770abf0e002$/ : /6cfd1ea6-e841-4c6a-98d2-b87a0b68ee74$/);
  }
});
