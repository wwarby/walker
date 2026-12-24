// Which language a visitor gets: the one they picked, else their browser's, and never one that fights them.
import { test, expect, open, ORIGIN } from "./site.mjs";
import { addressOf, languages } from "../source.mjs";

const shows = async (page, code) => {
  await page.waitForURL((url) => url.origin === ORIGIN && url.pathname === addressOf(code));
  await expect(page.locator("html")).toHaveAttribute("lang", languages.find((l) => l.code === code).hreflang);
  await expect(page.locator("#guide-watch")).toBeAttached();
};
const menu = (page, which = "nav") => page.locator(which === "nav" ? "header [data-lang-menu]" : "footer [data-lang-menu]");

const browsers = [
  [["de-DE", "de", "en"], "de"], [["de"], "de"], [["fr-CA", "en-CA"], "fr"], [["en-US", "de"], "en"], [["en"], "en"], [["cy", "is", "sv-SE"], "sv"], [["cy", "en-GB", "fr"], "en"], [["cy"], "en"],
  [["nb-NO"], "no"], [["nn-NO"], "no"], [["no"], "no"], [["iw-IL"], "he"], [["he"], "he"], [["in-ID"], "id"], [["ms-MY"], "ms"], [["pt-PT"], "pt"], [["pt-BR"], "pt"],
  [["zh-CN"], "zh-hans"], [["zh"], "zh-hans"], [["zh-SG"], "zh-hans"], [["zh-Hans-HK"], "zh-hans"], [["zh-TW"], "zh-hant"], [["zh-HK"], "zh-hant"], [["zh-Hant"], "zh-hant"], [["zh-Hant-HK"], "zh-hant"], [["zh-MO"], "zh-hant"],
  [["DE_de"], "de"], [[""], "en"],
];
for (const [speaks, code] of browsers) {
  test.describe(`a browser that speaks ${speaks.join(", ") || "nothing"}`, () => {
    test.use({ speaks });
    test(`opens in ${code}${["de", "en", "zh-hant"].includes(code) && speaks.length > 1 ? "" : " @once"}`, async ({ page }) => {
      await page.goto("/");
      await shows(page, code);
      await expect(menu(page)).toHaveValue(addressOf(code));
    });
  });
}

test.describe("a German visitor", () => {
  test.use({ speaks: ["de-DE", "de"] });

  test("is sent on with the rest of the address", async ({ page }) => {
    await page.goto("/?utm_source=forum&utm_campaign=x#installation");
    await shows(page, "de");
    expect(page.url()).toBe(`${ORIGIN}/de/?utm_source=forum&utm_campaign=x#installation`);
  });

  test("isn't moved off a page someone sent them", async ({ page }) => {
    await page.goto("/fr/");
    await shows(page, "fr");
  });

  test("can choose English, now and next time", async ({ page }) => {
    await page.goto("/");
    await shows(page, "de");
    await menu(page).selectOption({ label: "English" });
    await shows(page, "en");
    await page.goto("/");
    await shows(page, "en");
  });

  test.describe("with storage turned off", () => {
    test.use({ storage: "blocked" });
    test("can still choose English", async ({ page }) => {
      await page.goto("/");
      await shows(page, "de");
      await menu(page).selectOption({ label: "English" });
      await shows(page, "en");
      await page.reload();
      await shows(page, "en");
    });
  });
});

for (const which of ["nav", "footer"]) {
  test(`the ${which} menu changes the language, keeps the place on the page, and remembers`, async ({ page }) => {
    await open(page, "/#faq");
    await menu(page, which).selectOption({ label: "日本語" });
    await shows(page, "ja");
    expect(new URL(page.url()).hash).toBe("#faq");
    await page.goto("/");
    await shows(page, "ja");
    await page.goto("/de/");
    await shows(page, "ja");
  });
}

test("a remembered language the site no longer has is ignored", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("lang", "tlh"));
  await page.goto("/");
  await shows(page, "en");
  await page.goto("/fr/");
  await shows(page, "fr");
});

test("going back after changing language never leaves the menu saying one language and the page another", async ({ page }) => {
  await open(page, "/fr/");
  await menu(page).selectOption({ label: "Italiano" });
  await shows(page, "it");
  await page.goBack();
  await expect(page.locator("#guide-watch")).toBeAttached();
  const agree = () => page.evaluate(() => [...document.querySelectorAll("[data-lang-menu]")].every((m) => m.selectedOptions[0].lang === document.documentElement.lang));
  await expect.poll(agree).toBe(true);
});

test("a page the browser kept for the back button shows its own language in the menu", async ({ page }) => {
  await open(page, "/fr/");
  // As kept: the menu still on the language they left for
  await page.evaluate(() => {
    for (const m of document.querySelectorAll("[data-lang-menu]")) m.value = "/it/";
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });
  for (const which of ["nav", "footer"]) await expect(menu(page, which)).toHaveValue("/fr/");
});

test.describe("a search engine", () => {
  test.use({ speaks: ["de"], userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" });
  test("sees the page it asked for", async ({ page }) => {
    await page.goto("/");
    await shows(page, "en");
  });
});

test("both menus list every language in its own name", async ({ page }) => {
  await open(page);
  for (const which of ["nav", "footer"]) await expect(menu(page, which).locator("option")).toHaveText(languages.map((l) => l.name));
});
