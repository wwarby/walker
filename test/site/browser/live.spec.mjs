// The live site itself, as a new visitor finds it: test/site.sh live. Nothing here sends a message or counts a visit.
import { test, expect, open, LIVE, ORIGIN } from "./site.mjs";
import { languages, addressOf, releases } from "../source.mjs";

test.skip(!LIVE, "only against the live site");

test("the page opens and works @live", async ({ page }) => {
  await open(page);
  await expect(page.locator(".hero-pills")).toContainText(releases[0]);
  await page.locator("#guide-watch").selectOption("Venu 3");
  await expect(page.locator("[data-guide-family]:visible")).toHaveCount(1);
  await page.locator('[data-toggle="miles"]').click();
  await expect(page.locator('.watch--hero [data-v="dist"]')).toHaveText(/mi$/);
});

test("every language, the sitemap and robots.txt answer, and a wrong address says so @live", async ({ request }) => {
  for (const { code, hreflang } of languages) {
    const response = await request.get(ORIGIN + addressOf(code));
    expect(response.status(), code).toBe(200);
    expect(await response.text(), code).toContain(`<html lang="${hreflang}"`);
  }
  for (const path of ["/sitemap.xml", "/robots.txt"]) expect((await request.get(ORIGIN + path)).status(), path).toBe(200);
  expect((await request.get(`${ORIGIN}/not-a-page`)).status()).toBe(404);
  const plain = await request.get("http://walker.unreasonablypopular.com/", { maxRedirects: 0 });
  expect(plain.headers().location).toBe(`${ORIGIN}/`);
});

test("what the page leans on answers: the usage script, the spam check and the contact Worker @live", async ({ request }) => {
  const usage = await request.get("https://i.unreasonablypopular.com/s.js");
  expect(usage.status()).toBe(200);
  for (const part of ["isOptedOut", "data-analytics-opt-out", "data-errors"]) expect(await usage.text()).toContain(part);
  expect((await request.get("https://challenges.cloudflare.com/turnstile/v0/api.js")).status()).toBe(200);
  // Without a spam check token the Worker refuses, so this sends no email
  const contact = await request.post("https://walker-api.unreasonablypopular.com/contact", { headers: { Origin: ORIGIN }, multipart: { email: "test@example.com", message: "Test" } });
  expect(contact.status()).toBe(403);
  expect(await contact.json()).toEqual({ ok: false, error: "captcha" });
  expect(contact.headers()["access-control-allow-origin"]).toBe(ORIGIN);
});
