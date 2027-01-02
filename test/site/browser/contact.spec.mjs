// The "Get in touch" form, talking to its own Worker (contact-worker/): what people send arrives, and whatever goes
// wrong they're told in words, keep what they wrote, and can try again.
import { test, expect, open } from "./site.mjs";
import { languages, text, watches } from "../source.mjs";

const form = (page) => ({
  name: page.locator("#contact-name"), email: page.locator("#contact-email"), watch: page.locator("#contact-watch"), message: page.locator("#contact-message"),
  picker: page.locator("#contact-files"), files: page.locator("#contact-file-list li"), send: page.locator("#contact-send"),
  error: page.locator("#contact-error"), sent: page.locator("#contact-sent"), again: page.locator("#contact-again"), whole: page.locator("#contact-form"),
});
const file = (name, bytes = 10) => ({ name, mimeType: "application/octet-stream", buffer: Buffer.alloc(bytes, name) });
const MB = 1024 * 1024;

async function fill(page, email = "ann@example.com", message = "My steps stay at zero") {
  await form(page).email.fill(email);
  await form(page).message.fill(message);
}

// The page after something went wrong: the reason in its language, nothing lost, and Send ready to press again
async function toldWhy(page, reason, code = "en") {
  const f = form(page);
  await expect(f.error).toBeVisible();
  await expect(f.error).toHaveText(text(code, `form_err_${reason}`));
  await expect(f.send).toBeEnabled();
  await expect(f.whole).toBeVisible();
  await expect(f.sent).toBeHidden();
}

test("everything filled in arrives, attachments and all", async ({ page, worker }) => {
  await open(page);
  const f = form(page);
  await f.name.fill("Zoë <b>Walker</b>");
  await fill(page, "  zoe+walks@example.co.uk ", "Line one\nLine two & <script>alert(1)</script> 日本語 🚶");
  await f.watch.selectOption("fēnix 7 Pro");
  await f.picker.setInputFiles([file("photo 1.JPG", 3000), file("über-walk.fit", 200)]);
  await expect(f.files).toHaveCount(2);
  await f.send.click();
  await expect(f.sent).toBeVisible();
  await expect(f.sent).toBeFocused();
  await expect(f.whole).toBeHidden();
  expect(worker.emails).toHaveLength(1);
  const [email] = worker.emails;
  expect(email.reply_to).toBe("zoe+walks@example.co.uk");
  expect(email.subject).toBe("Walker: Zoë <b>Walker</b> (fēnix 7 Pro)");
  expect(email.text).toContain("Line one\nLine two & <script>alert(1)</script> 日本語 🚶");
  expect(email.text).toContain("Page: https://walker.unreasonablypopular.com/");
  expect(email.html).not.toContain("<script>");
  expect(email.attachments.map((a) => [a.filename, Buffer.from(a.content, "base64").length])).toEqual([["photo 1.JPG", 3000], ["über-walk.fit", 200]]);
  expect(worker.tokens).toEqual(["token-1"]);
});

test("an email address and a message are enough", async ({ page, worker }) => {
  await open(page);
  await fill(page);
  await form(page).send.click();
  await expect(form(page).sent).toBeVisible();
  expect(worker.emails[0].text).toContain("Watch: not given");
  expect(worker.emails[0].attachments).toEqual([]);
  expect(await page.evaluate(() => window.__counted)).toEqual([["form_submit", { form: "contact", outcome: "sent" }]]);
});

test("another message can follow the first, starting empty but for the watch", async ({ page, worker }) => {
  await page.addInitScript(() => localStorage.setItem("walker.watch", "Venu 3"));
  await open(page);
  const f = form(page);
  await fill(page);
  await f.picker.setInputFiles([file("a.png")]);
  await f.send.click();
  await f.again.click();
  await expect(f.whole).toBeVisible();
  await expect(f.sent).toBeHidden();
  await expect(f.message).toBeFocused();
  await expect(f.message).toHaveValue("");
  await expect(f.email).toHaveValue("");
  await expect(f.files).toHaveCount(0);
  await expect(f.watch).toHaveValue("Venu 3");
  await fill(page, "ann@example.com", "One more thing");
  await f.send.click();
  await expect(f.sent).toBeVisible();
  expect(worker.emails.map((e) => e.attachments.length)).toEqual([1, 0]);
  expect(worker.tokens).toEqual(["token-1", "token-2"]);
});

test("an empty form says what's missing, and stops saying it once it's there", async ({ page, worker }) => {
  await open(page);
  const f = form(page);
  await f.send.click();
  await toldWhy(page, "required");
  await expect(f.email).toBeFocused();
  await expect(f.email).toHaveAttribute("aria-invalid", "true");
  await expect(f.message).toHaveAttribute("aria-invalid", "true");
  await f.email.fill("ann@example.com");
  await expect(f.email).not.toHaveAttribute("aria-invalid");
  await f.message.fill("   \n ");
  await f.send.click();
  await toldWhy(page, "required");
  await expect(f.message).toBeFocused();
  expect(worker.emails).toEqual([]);
});

test("an address no reply could reach is caught before sending", async ({ page, worker }) => {
  await open(page);
  for (const address of ["ann", "ann@", "@example.com", "ann@example", "ann@example.c", "ann smith@example.com", "ann@exam ple.com", "ann@example.com, bob@example.com", "<ann@example.com>"]) {
    await fill(page, address);
    await form(page).send.click();
    await toldWhy(page, "email");
    await expect(form(page).email).toBeFocused();
  }
  expect(worker.emails).toEqual([]);
});

test("attachments can be added in turns, taken off again, and aren't added twice", async ({ page, worker }) => {
  await open(page);
  const f = form(page);
  await f.picker.setInputFiles([file("one.png", 2048), file("two.pdf", 3 * MB)]);
  await f.picker.setInputFiles([file("three.gpx"), file("one.png", 2048)]);
  await expect(f.files).toHaveCount(3);
  await expect(f.files.nth(0)).toContainText("2 KB");
  await expect(f.files.nth(1)).toContainText("3.0 MB");
  await page.getByRole("button", { name: "Remove two.pdf" }).click();
  await expect(f.files.locator(".file-name")).toHaveText(["one.png", "three.gpx"]);
  await fill(page);
  await f.send.click();
  await expect(f.sent).toBeVisible();
  expect(worker.emails[0].attachments.map((a) => a.filename)).toEqual(["one.png", "three.gpx"]);
});

test("too many, too big or the wrong kind of file is refused with a reason, keeping the good ones", async ({ page }) => {
  await open(page);
  const f = form(page);
  await f.picker.setInputFiles([file("good.png")]);
  await f.picker.setInputFiles(["a", "b", "c", "d", "e"].map((n) => file(`${n}.png`)));
  await toldWhy(page, "big");
  await f.picker.setInputFiles([file("film.mp4", 10 * MB)]);
  await toldWhy(page, "big");
  for (const name of ["walker.exe", "page.html", "png", "photo.png.app"]) {
    await f.picker.setInputFiles([file(name)]);
    await toldWhy(page, "type");
  }
  await expect(f.files).toHaveCount(1);
  await f.picker.setInputFiles(["a", "b", "c", "d"].map((n) => file(`${n}.png`)));
  await expect(f.files).toHaveCount(5);
  await expect(f.error).toBeHidden();
});

test("the most the form allows is what the Worker takes", async ({ page, browserName, worker }) => {
  await open(page);
  const f = form(page);
  await fill(page, `${"a".repeat(64)}@example.com`);
  await f.message.evaluate((el) => { el.value = "m\n".repeat(5000); });
  await f.name.evaluate((el) => { el.value = "n".repeat(100); });
  // Playwright shows a test nothing of what Firefox sends once it is over 10 MB, form and all
  await f.picker.setInputFiles([file("a.zip", 9 * MB), file("b.csv", browserName === "firefox" ? MB / 2 : MB)]);
  await expect(f.files).toHaveCount(2);
  await f.send.click();
  // Ten megabytes take a while to go through the test's own plumbing
  await expect(f.sent).toBeVisible({ timeout: 30_000 });
  expect(worker.emails).toHaveLength(1);
});

test("files can be dropped on the form", async ({ page }) => {
  await open(page);
  const drop = async (names) => page.evaluate((names) => {
    const data = new DataTransfer();
    for (const name of names) data.items.add(new File(["x"], name));
    const target = document.querySelector("label[for=contact-files]");
    for (const type of ["dragenter", "dragover", "drop"]) target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }));
  }, names);
  await drop(["shot.png"]);
  await expect(form(page).files).toHaveCount(1);
  await drop([]); // some text, say
  await expect(form(page).files).toHaveCount(1);
  await expect(form(page).error).toBeHidden();
  await drop(["walker.exe"]);
  await toldWhy(page, "type");
});

const replies = {
  "too many messages": [{ status: 429, json: { ok: false, error: "rate" } }, "rate", "rate"],
  "too much attached": [{ status: 413, json: { ok: false, error: "too_big" } }, "big", "too_big"],
  "something the Worker won't take": [{ status: 400, json: { ok: false, error: "invalid" } }, "required", "invalid"],
  "a failed spam check": [{ status: 403, json: { ok: false, error: "captcha" } }, "captcha", "captcha"],
  "an email service that's down": [{ status: 502, json: { ok: false, error: "failed" } }, "failed", "failed"],
  "an error nobody planned for": [{ status: 500, json: { ok: false, error: "new_kind" } }, "failed", "failed"],
  "an error page instead of an answer": [{ status: 502, contentType: "text/html", body: "<h1>Bad gateway</h1>" }, "failed", "failed"],
  "an answer that's empty": [{ status: 200, body: "" }, "failed", "failed"],
};
for (const [what, [reply, reason, counted]] of Object.entries(replies)) {
  test(`${what}: they're told, nothing they wrote is lost, and trying again works`, async ({ page, worker }) => {
    await open(page);
    const f = form(page);
    await fill(page);
    await f.picker.setInputFiles([file("a.png")]);
    worker.answer = (route) => route.fulfill({ headers: { "access-control-allow-origin": "*" }, ...reply });
    await f.send.click();
    await toldWhy(page, reason);
    expect(await page.evaluate(() => window.__counted.at(-1)[1].outcome)).toBe(counted);
    await expect(f.message).toHaveValue("My steps stay at zero");
    worker.answer = null;
    await f.send.click();
    await expect(f.sent).toBeVisible();
    expect(worker.emails[0].attachments).toHaveLength(1);
  });
}

test("no connection: they're told, and it goes once they're back", async ({ page, worker, seen }) => {
  await open(page);
  await fill(page);
  worker.answer = (route) => route.abort("internetdisconnected");
  await form(page).send.click();
  await toldWhy(page, "offline");
  worker.answer = null;
  await form(page).send.click();
  await expect(form(page).sent).toBeVisible();
  // Each browser grumbles about the lost connection in its own words
  seen.problems = seen.problems.filter((p) => !/walker-api\.unreasonablypopular\.com|due to access control/.test(p));
});

test("pressing Send twice sends once", async ({ page, worker }) => {
  await open(page);
  await fill(page);
  let answer;
  const held = new Promise((resolve) => { answer = resolve; });
  let asked = 0;
  worker.answer = async (route) => { asked++; await held; await route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { ok: true } }); };
  await form(page).send.dblclick();
  await expect(form(page).send).toBeDisabled();
  await form(page).email.press("Enter");
  await expect.poll(() => asked).toBe(1);
  answer();
  await expect(form(page).sent).toBeVisible();
  expect(asked).toBe(1);
});

for (const spamCheck of ["fails", "blocked"]) {
  test.describe(`a spam check that's ${spamCheck}`, () => {
    test.use({ spamCheck });
    test("says so, and leaves the form ready to try again", async ({ page, worker }) => {
      await open(page);
      await fill(page);
      await form(page).send.click();
      await toldWhy(page, "captcha");
      await form(page).send.click();
      await toldWhy(page, "captcha");
      expect(worker.emails).toEqual([]);
    });
  });
}
for (const spamCheck of ["asks again", "blocked once"]) {
  test.describe(`a spam check that's ${spamCheck}`, () => {
    test.use({ spamCheck });
    test("works on a later try", async ({ page, worker }) => {
      await open(page);
      await fill(page);
      await form(page).send.click();
      await expect(page.locator("#contact-error:visible, #contact-sent:visible")).toHaveCount(1);
      if (await form(page).error.isVisible()) await form(page).send.click();
      await expect(form(page).sent).toBeVisible();
      expect(worker.emails).toHaveLength(1);
    });
  });
}
test.describe("a spam check that never answers", () => {
  test.use({ spamCheck: "silent" });
  test("doesn't leave the form sending for ever", async ({ page }) => {
    await page.clock.install();
    await open(page);
    await fill(page);
    await form(page).send.click();
    await expect(form(page).send).toBeDisabled();
    await expect.poll(async () => { await page.clock.runFor(10_000); return form(page).error.isVisible(); }).toBe(true);
    await toldWhy(page, "captcha");
  });
});

test("the watch picked in the setup guide is picked here too, unless they choose another", async ({ page }) => {
  await open(page);
  await page.locator("#guide-watch").selectOption("fēnix 8");
  await expect(form(page).watch).toHaveValue("fēnix 8");
  await page.locator("#guide-watch").selectOption("Venu 3S");
  await expect(form(page).watch).toHaveValue("Venu 3S");
  await form(page).watch.selectOption({ label: "Another watch, or not sure" });
  await page.locator("#guide-watch").selectOption("fēnix 8");
  await expect(form(page).watch).toHaveValue("Another watch or not sure");
});

test("every supported watch can be chosen, and the last choice is another watch", async ({ page }) => {
  await open(page);
  const options = await form(page).watch.locator("option").evaluateAll((all) => all.map((o) => o.value));
  expect(options.slice(1, -1).sort()).toEqual([...watches].sort());
  expect(options[0]).toBe("");
  expect(options.at(-1)).toBe("Another watch or not sure");
});

test("the trap for bots is out of people's way", async ({ page }) => {
  await open(page);
  const trap = page.locator("#contact-website");
  await expect(trap).not.toBeInViewport();
  expect(await trap.evaluate((el) => [el.tabIndex, Boolean(el.closest("[aria-hidden=true]"))])).toEqual([-1, true]);
});

test("in every language, errors and thanks are in that language @once", async ({ page }) => {
  test.slow();
  for (const { code } of languages.filter((l) => l.code !== "en")) {
    await open(page, `/${code}/`);
    await form(page).send.click();
    await toldWhy(page, "required", code);
    await fill(page);
    // By keyboard: the page is still gliding up to the empty field, faster than any hand could follow
    await form(page).send.press("Enter");
    await expect(form(page).sent).toBeVisible();
    await expect(form(page).sent).toContainText(text(code, "form_sent"));
  }
});

test.describe("with cookies and storage turned off", () => {
  test.use({ storage: "blocked" });
  test("the form still sends", async ({ page, worker }) => {
    await open(page);
    await fill(page);
    await form(page).send.click();
    await expect(form(page).sent).toBeVisible();
    expect(worker.emails).toHaveLength(1);
  });
});

test.describe("without the usage script", () => {
  test.use({ usage: "blocked" });
  test("the form still sends", async ({ page }) => {
    await open(page);
    await fill(page);
    await form(page).send.click();
    await expect(form(page).sent).toBeVisible();
  });
});
