// What every browser test shares: the built site served at its real address, everything outside it stood in for, and a
// check after each test that nothing went wrong unseen (a script error, a missing file, a call to a stranger).
import { test as base, expect } from "@playwright/test";
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { handleContact } from "../../../contact-worker/src/index.js";
import { BUILT, ORIGIN } from "../source.mjs";

export { expect, ORIGIN };
export const LIVE = !!process.env.LIVE;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".ico": "image/x-icon", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain", ".webmanifest": "application/manifest+json",
};
const isFile = (path) => existsSync(path) && statSync(path).isFile();

// As GitHub Pages serves it: folders by their index.html, and 404.html for anything missing
function serve(route) {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  let file = normalize(join(BUILT, path));
  if (!file.startsWith(BUILT)) return route.abort();
  if (path.endsWith("/")) file = join(file, "index.html");
  const found = isFile(file);
  if (!found) file = join(BUILT, "404.html");
  return route.fulfill({ status: found ? 200 : 404, contentType: TYPES[extname(file)] || "application/octet-stream", body: readFileSync(file) });
}

// Cloudflare's spam check. "passes"; "asks again" (fails once, then passes); "fails"; "silent" (never answers);
// "blocked" (its script never arrives, as with some ad blockers); "blocked once"
const turnstile = (mood) => `(function () {
  var options, asked = 0, given = "";
  window.turnstile = {
    render: function (el, o) {
      if (!document.querySelector(el)) throw new Error("no place for the check");
      options = o; window.__turnstile = o; return "w1";
    },
    execute: function () {
      asked++;
      var mood = ${JSON.stringify(mood)};
      if (mood === "silent") return;
      setTimeout(function () {
        if (mood === "fails" || (mood === "asks again" && asked === 1)) options["error-callback"]("300010");
        else { given = "token-" + asked; options.callback(given); }
      }, 0);
    },
    reset: function () { given = ""; }, remove: function () {}, getResponse: function () { return given || undefined; }, isExpired: function () { return false; },
  };
  var ready = new URL(document.currentScript.src).searchParams.get("onload");
  if (ready && window[ready]) window[ready]();
})();`;

// The usage script's opt-out, as i.wwarby.com/s.js does it; what it's asked to count goes in window.__counted
const USAGE = `(function () {
  var KEY = "usage-analytics-opt-out", get = function () { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } };
  window.__counted = [];
  window.usage = {
    isOptedOut: get, track: function (name, props) { window.__counted.push([name, props]); },
    optOut: function () { try { localStorage.setItem(KEY, "1"); } catch (e) {} }, optIn: function () { try { localStorage.removeItem(KEY); } catch (e) {} },
  };
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-analytics-opt-out]")) window.usage.optOut();
    else if (e.target.closest("[data-analytics-opt-in]")) window.usage.optIn();
  }, true);
})();`;

const ENV = {
  APP_NAME: "Walker", TO_EMAIL: "walker@wwarby.com", FROM_EMAIL: "Walker website <walker-site@wwarby.com>", ALLOWED_ORIGINS: ORIGIN,
  TURNSTILE_HOSTNAMES: "walker.wwarby.com", TURNSTILE_SECRET: "secret", RESEND_API_KEY: "test",
};

export const test = base.extend({
  // The visitor's languages, most wanted first. Null leaves the browser's own
  speaks: [null, { option: true }],
  // "works", or "blocked" as with cookies turned off, where touching localStorage throws
  storage: ["works", { option: true }],
  spamCheck: ["passes", { option: true }],
  usage: ["counts", { option: true }], // or "blocked"

  // The contact form's own Worker (contact-worker/), listening on this computer, with its emails kept in `emails`
  worker: [async ({}, use) => {
    const worker = { emails: [], tokens: [], port: 0, answer: null };
    const fetcher = async (url, init) => {
      if (url.includes("siteverify")) {
        worker.tokens.push(init.body.get("response"));
        return Response.json({ success: true, hostname: "walker.wwarby.com" });
      }
      worker.emails.push(JSON.parse(init.body));
      return new Response("{}");
    };
    const server = createServer(async (request, response) => {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const result = await handleContact(new Request("https://walker-api.wwarby.com/contact", { method: "POST", headers: request.headers, body: Buffer.concat(chunks) }), ENV, fetcher);
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    worker.port = server.address().port;
    await use(worker);
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }, {}],

  // What went wrong. Runs for every test, whether it asks for it or not, or its pages would come from the live site.
  // A test that expects a problem takes it off the list
  seen: [async ({ context, page, browserName, speaks, storage, spamCheck, usage, worker }, use) => {
    if (!LIVE && !isFile(join(BUILT, "index.html"))) throw new Error("No built site in _site: run test/site.sh");
    const seen = { problems: [], strangers: [] };
    let checks = 0;
    await context.addInitScript(({ speaks, storage }) => {
      if (speaks) {
        Object.defineProperty(navigator, "languages", { configurable: true, get: () => speaks });
        Object.defineProperty(navigator, "language", { configurable: true, get: () => speaks[0] });
      }
      if (storage === "blocked") Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("The operation is insecure.", "SecurityError"); } });
    }, { speaks, storage });
    // Playwright can't see the files in what Safari sends, so there the form's bytes are made up in the page first
    if (browserName === "webkit") {
      await context.addInitScript(() => {
        const send = window.fetch;
        window.fetch = async (url, init) => {
          if (!(init?.body instanceof FormData)) return send(url, init);
          const form = new Response(init.body);
          return send(url, { ...init, headers: { "Content-Type": form.headers.get("Content-Type") }, body: await form.arrayBuffer() });
        };
      });
    }
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === ORIGIN) return LIVE ? route.continue() : serve(route);
      if (["blob:", "data:"].includes(url.protocol)) return route.continue();
      if (url.host === "i.wwarby.com") return usage === "blocked" ? route.abort("blockedbyclient") : route.fulfill({ contentType: "text/javascript", body: USAGE });
      if (url.host === "challenges.cloudflare.com") {
        checks++;
        if (spamCheck === "blocked" || (spamCheck === "blocked once" && checks === 1)) return route.abort("blockedbyclient");
        return route.fulfill({ contentType: "text/javascript", body: turnstile(spamCheck) });
      }
      if (url.host === "walker-api.wwarby.com") {
        if (worker.answer) return worker.answer(route);
        return route.fetch({ url: `http://127.0.0.1:${worker.port}/contact` }).then((response) => route.fulfill({ response }));
      }
      if (url.host === "bestgarminapps.com") return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="48"/>' });
      if (url.host === "fonts.googleapis.com") return route.fulfill({ contentType: "text/css", body: "" });
      if (url.host === "fonts.gstatic.com") return route.abort();
      seen.strangers.push(url.href);
      return route.abort();
    });
    page.on("pageerror", (error) => seen.problems.push(`script error: ${error.message}`));
    page.on("console", (message) => {
      // Missing files are said again, in more detail, by the checks below. 2152398850 is Firefox's NS_BINDING_ABORTED: a
      // font still loading as the visitor moved to the next page
      if (message.type() === "error" && !/Failed to load resource|due to access control checks|download failed .* status=2152398850 /.test(message.text())) seen.problems.push(`console: ${message.text()}`);
    });
    page.on("response", (response) => {
      if (response.url().startsWith(ORIGIN) && response.status() >= 400) seen.problems.push(`${response.status()} ${response.url()}`);
    });
    page.on("requestfailed", (request) => {
      // Moving to the next page cancels what the last one was still loading, in each browser's own words
      const why = request.failure()?.errorText ?? "";
      if (request.url().startsWith(ORIGIN) && !/ERR_ABORTED|NS_BINDING_ABORTED|cancell?ed/i.test(why)) seen.problems.push(`${why} ${request.url()}`);
    });
    await use(seen);
    expect(seen.problems, "nothing went wrong unseen").toEqual([]);
    expect(seen.strangers, "the page called nobody unexpected").toEqual([]);
  }, { auto: true }],
});

// Straight to a page as someone who has chosen its language, so nothing sends them elsewhere
export async function open(page, path = "/") {
  await page.goto(path);
  // walker.js has run once the setup guide has its picker
  await expect(page.locator("#guide-watch")).toBeAttached();
}

// The page, laid out and settled: fonts in and every picture on its way
export const settled = (page) => page.evaluate(() => document.fonts.ready.then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))));

// How far the page can be pushed sideways, which should be nowhere, and what's sticking out
export const overflow = (page) => page.evaluate(() => {
  const wide = document.documentElement.clientWidth;
  const clipped = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== "visible") return true; return false; };
  return {
    by: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - wide,
    what: [...document.body.querySelectorAll("*")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 1 && (r.right > wide + 1 || r.left < -1) && getComputedStyle(el).visibility !== "hidden" && !el.closest("[aria-hidden=true], .honeypot, .skip, .visually-hidden") && !clipped(el);
    }).map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""} ${el.textContent.trim().slice(0, 30)}`).slice(0, 5),
  };
});
