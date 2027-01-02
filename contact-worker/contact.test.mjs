// Tests for the contact form Worker, with Turnstile and Resend faked. Run from this folder: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { handleContact, LIMITS } from "./src/index.js";

const SITE = "https://walker.unreasonablypopular.com";
const API = "https://walker-api.unreasonablypopular.com/contact";
const env = {
  APP_NAME: "Walker",
  TO_EMAIL: "walker@unreasonablypopular.com",
  FROM_EMAIL: "Walker website <walker-site@wwarby.com>",
  ALLOWED_ORIGINS: SITE,
  TURNSTILE_HOSTNAMES: "walker.unreasonablypopular.com",
  TURNSTILE_SECRET: "secret",
  RESEND_API_KEY: "re_test",
};

function fakes({ captcha = true, hostname = "walker.unreasonablypopular.com", resendOk = true } = {}) {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url, init });
    if (url.includes("siteverify")) return Response.json({ success: captcha, hostname });
    return new Response(resendOk ? '{"id":"x"}' : '{"message":"no"}', { status: resendOk ? 200 : 422 });
  };
  return { calls, fetcher };
}

function request(fields = {}, files = [], headers = {}) {
  const form = new FormData();
  const all = { name: "Ann Walker", email: "ann@example.com", watch: "fēnix 7", message: "Hello\r\nthere", "cf-turnstile-response": "tok", page: `${SITE}/de/`, ...fields };
  for (const [k, v] of Object.entries(all)) if (v != null) form.append(k, v);
  for (const f of files) form.append("attachment", f);
  return new Request(API, { method: "POST", body: form, headers: { Origin: SITE, ...headers } });
}

test("sends the message with attachments to Resend, with the sender as Reply-To", async () => {
  const { calls, fetcher } = fakes();
  const png = new File([new Uint8Array([137, 80, 78, 71])], "screen shot.png", { type: "image/png" });
  const res = await handleContact(request({}, [png]), env, fetcher);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, "https://api.resend.com/emails");
  assert.equal(calls[1].init.headers.Authorization, "Bearer re_test");
  const email = JSON.parse(calls[1].init.body);
  assert.equal(email.from, "Walker website <walker-site@wwarby.com>");
  assert.deepEqual(email.to, ["walker@unreasonablypopular.com"]);
  assert.equal(email.reply_to, "ann@example.com");
  assert.equal(email.subject, "Walker: Ann Walker (fēnix 7)");
  assert.match(email.text, /^From: Ann Walker <ann@example.com>$/m);
  assert.match(email.text, /Hello\nthere/);
  assert.match(email.text, /Page: https:\/\/walker.unreasonablypopular.com\/de\//);
  assert.deepEqual(email.attachments, [{ filename: "screen shot.png", content: "iVBORw==" }]);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), SITE);
});

test("passes the visitor's IP to Turnstile and the secret from the environment", async () => {
  const { calls, fetcher } = fakes();
  await handleContact(request({}, [], { "CF-Connecting-IP": "203.0.113.7" }), env, fetcher);
  const body = calls[0].init.body;
  assert.equal(body.get("secret"), "secret");
  assert.equal(body.get("response"), "tok");
  assert.equal(body.get("remoteip"), "203.0.113.7");
});

test("name and watch are optional", async () => {
  const { calls, fetcher } = fakes();
  const res = await handleContact(request({ name: "", watch: "" }), env, fetcher);
  assert.equal(res.status, 200);
  const email = JSON.parse(calls[1].init.body);
  assert.equal(email.subject, "Walker: ann@example.com");
  assert.match(email.text, /^From: ann@example.com$/m);
  assert.match(email.text, /^Watch: not given$/m);
  assert.ok(email.html.includes('<a href="mailto:ann@example.com">ann@example.com</a>'));
});

test("escapes HTML in the email", async () => {
  const { calls, fetcher } = fakes();
  await handleContact(request({ name: "<b>x</b>", watch: "<i>w</i>", message: "<script>alert(1)</script>" }), env, fetcher);
  const email = JSON.parse(calls[1].init.body);
  assert.ok(!email.html.includes("<script>"));
  assert.ok(!email.html.includes("<b>x</b>"));
  assert.ok(email.html.includes("&lt;script&gt;"));
});

test("the reply link can't smuggle extra mailto fields such as Bcc", async () => {
  const { calls, fetcher } = fakes();
  const sender = "alice?bcc=hidden%40example.net&x=@example.com";
  const res = await handleContact(request({ email: sender }), env, fetcher);
  assert.equal(res.status, 200);
  const { html } = JSON.parse(calls[1].init.body);
  const href = html.match(/href="mailto:([^"]*)"/)[1];
  assert.ok(!href.includes("?") && !href.includes("&"), href);
  assert.equal(decodeURIComponent(href), sender);
});

test("keeps header fields on one line", async () => {
  const { calls, fetcher } = fakes();
  await handleContact(request({ name: "Ann\r\nBcc: evil@example.com", watch: "fēnix\n7" }), env, fetcher);
  const email = JSON.parse(calls[1].init.body);
  assert.equal(email.subject, "Walker: Ann Bcc: evil@example.com (fēnix 7)");
  assert.ok(!email.subject.includes("\n"));
});

test("refuses a failed or foreign Turnstile token without sending", async () => {
  for (const options of [{ captcha: false }, { hostname: "evil.example" }]) {
    const { calls, fetcher } = fakes(options);
    const res = await handleContact(request(), env, fetcher);
    assert.equal(res.status, 403);
    assert.equal((await res.json()).error, "captcha");
    assert.equal(calls.length, 1);
  }
  const { calls, fetcher } = fakes();
  const res = await handleContact(request({ "cf-turnstile-response": "" }), env, fetcher);
  assert.equal(res.status, 403);
  assert.equal(calls.length, 0);
});

test("refuses missing or bad fields", async () => {
  const cases = [
    { email: "" },
    { email: "nope" },
    { email: "a@b" },
    { message: "  " },
    { name: "x".repeat(LIMITS.name + 1) },
    { watch: "x".repeat(LIMITS.watch + 1) },
    { message: "x".repeat(LIMITS.message + 1) },
  ];
  for (const fields of cases) {
    const { calls, fetcher } = fakes();
    const res = await handleContact(request(fields), env, fetcher);
    assert.equal(res.status, 400, JSON.stringify(fields).slice(0, 60));
    assert.equal((await res.json()).error, "invalid");
    assert.equal(calls.length, 1, "only Turnstile is called");
  }
});

test("refuses too many, too big or unexpected files", async () => {
  const small = () => new File(["a"], "a.txt");
  let res = await handleContact(request({}, Array.from({ length: LIMITS.files + 1 }, small)), env, fakes().fetcher);
  assert.equal(res.status, 413);
  assert.equal((await res.json()).error, "too_big");
  res = await handleContact(request({}, [new File([new Uint8Array(LIMITS.totalBytes + 1)], "big.png")]), env, fakes().fetcher);
  assert.equal(res.status, 413);
  res = await handleContact(request({}, [new File(["MZ"], "setup.exe")]), env, fakes().fetcher);
  assert.equal(res.status, 400);
  res = await handleContact(request({}, [new File(["x"], "noextension")]), env, fakes().fetcher);
  assert.equal(res.status, 400);
});

test("accepts five allowed files and cleans their names", async () => {
  const { calls, fetcher } = fakes();
  const files = ["a.FIT", "b.gpx", "c.jpg", "d.log", "../../e.zip"].map((n) => new File(["x"], n));
  const res = await handleContact(request({}, files), env, fetcher);
  assert.equal(res.status, 200);
  const names = JSON.parse(calls[1].init.body).attachments.map((a) => a.filename);
  assert.deepEqual(names, ["a.FIT", "b.gpx", "c.jpg", "d.log", ".._.._e.zip"]);
});

test("quietly drops honeypot submissions", async () => {
  const { calls, fetcher } = fakes();
  const res = await handleContact(request({ website: "http://spam" }), env, fetcher);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(calls.length, 0);
});

test("rate limits per IP address", async () => {
  const keys = [];
  const limited = { ...env, LIMITER: { limit: async ({ key }) => (keys.push(key), { success: false }) } };
  const { calls, fetcher } = fakes();
  const res = await handleContact(request({}, [], { "CF-Connecting-IP": "198.51.100.2" }), limited, fetcher);
  assert.equal(res.status, 429);
  assert.equal((await res.json()).error, "rate");
  assert.deepEqual(keys, ["198.51.100.2"]);
  assert.equal(calls.length, 0);
});

test("refuses an oversized body before reading it", async () => {
  const req = new Request(API, { method: "POST", body: "x", headers: { Origin: SITE, "Content-Length": String(LIMITS.totalBytes * 2) } });
  const res = await handleContact(req, env, fakes().fetcher);
  assert.equal(res.status, 413);
});

test("refuses an oversized streamed body with no Content-Length, without parsing it or calling Turnstile", async () => {
  let pulled = 0;
  let cancelled = false;
  const chunk = new Uint8Array(1024 * 1024);
  const body = new ReadableStream({
    pull(controller) {
      pulled += 1;
      if (pulled > 100) return controller.close();
      controller.enqueue(chunk);
    },
    cancel() { cancelled = true; },
  });
  const req = new Request(API, { method: "POST", body, duplex: "half", headers: { Origin: SITE, "Content-Type": "multipart/form-data; boundary=x" } });
  assert.equal(req.headers.get("Content-Length"), null);
  const { calls, fetcher } = fakes();
  const res = await handleContact(req, env, fetcher);
  assert.equal(res.status, 413);
  assert.equal((await res.json()).error, "too_big");
  assert.equal(calls.length, 0);
  assert.ok(cancelled, "the upload is cancelled");
  assert.ok(pulled < 20, `stopped reading early (read ${pulled} MB)`);
});

test("reports a Resend failure", async () => {
  const res = await handleContact(request(), env, fakes({ resendOk: false }).fetcher);
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error, "failed");
});

test("only answers POST /contact from the site", async () => {
  assert.equal((await worker.fetch(new Request("https://walker-api.unreasonablypopular.com/"), env)).status, 404);
  assert.equal((await worker.fetch(new Request("https://walker-api.unreasonablypopular.com/event", { method: "POST" }), env)).status, 404);
  const pre = await worker.fetch(new Request(API, { method: "OPTIONS", headers: { Origin: SITE } }), env);
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("Access-Control-Allow-Origin"), SITE);
  const get = await worker.fetch(new Request(API, { headers: { Origin: SITE } }), env);
  assert.equal(get.status, 405);
  const other = await worker.fetch(new Request(API, { method: "POST", headers: { Origin: "https://evil.example" }, body: "x" }), env);
  assert.equal(other.status, 403);
  assert.equal(other.headers.get("Access-Control-Allow-Origin"), null);
  const pro = await worker.fetch(new Request(API, { method: "POST", headers: { Origin: "https://walkerpro.unreasonablypopular.com" }, body: "x" }), env);
  assert.equal(pro.status, 403);
});
