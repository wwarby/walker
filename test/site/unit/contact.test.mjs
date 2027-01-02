// The form (assets/site/contact.js, _layouts/home.html) and its Worker (contact-worker/) are deployed apart, so what one
// allows the other must too, or a message is refused after it's written. The Worker's own tests: contact-worker/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { ALLOWED_EXTENSIONS, LIMITS } from "../../../contact-worker/src/index.js";
import { BUILT, ORIGIN, read } from "../source.mjs";

const script = read("assets/site/contact.js");
const worker = read("contact-worker/src/index.js");
const page = new JSDOM(readFileSync(join(BUILT, "index.html"), "utf8")).window.document;
const form = page.querySelector("#contact-form");
const constant = (source, name) => source.match(new RegExp(`(?:var|const) ${name} = (.+);`))[1];

test("the form allows as many files, as many bytes and the same kinds as the Worker", () => {
  assert.equal(Number(constant(script, "MAX_FILES")), LIMITS.files);
  const bytes = constant(script, "MAX_BYTES").split("*").reduce((product, n) => product * Number(n), 1);
  assert.equal(bytes, LIMITS.totalBytes);
  const [, pattern, flags] = constant(script, "EXTENSIONS").match(/^\/(.+)\/(\w*)$/);
  const allowed = new RegExp(pattern, flags);
  for (const kind of ALLOWED_EXTENSIONS) assert.match(`a.${kind.toUpperCase()}`, allowed);
  const kinds = pattern.match(/\((.+)\)\$$/)[1].split("|").flatMap((k) => (k.includes("?") ? [k.replace(/.\?/, ""), k.replace("?", "")] : [k]));
  assert.deepEqual(kinds.sort(), [...ALLOWED_EXTENSIONS].sort());
  for (const kind of page.querySelector("#contact-files").accept.split(",").filter((a) => a.startsWith("."))) assert.ok(ALLOWED_EXTENSIONS.has(kind.slice(1)), kind);
});

test("the form and the Worker agree on what an email address is", () => {
  assert.equal(constant(script, "EMAIL"), constant(worker, "EMAIL"));
});

test("the form has the fields the Worker reads, no longer than it takes", () => {
  for (const name of ["name", "email", "watch", "message", "website"]) assert.equal(form.querySelectorAll(`[name=${name}]`).length, 1, name);
  for (const name of ["name", "email", "message"]) assert.equal(form.querySelector(`[name=${name}]`).maxLength, LIMITS[name], name);
  for (const { value } of form.querySelectorAll("#contact-watch option")) assert.ok(value.length <= LIMITS.watch);
  assert.equal(constant(script, "ENDPOINT"), JSON.stringify(form.action));
});

test("every refusal the Worker can give has words on the page", () => {
  const known = Object.fromEntries([...script.match(/known = \{ (.+) \}/)[1].matchAll(/(\w+): "(\w+)"/g)].map((m) => [m[1], m[2]]));
  const said = new Set([...page.querySelectorAll("#contact-messages [data-msg]")].map((m) => m.dataset.msg));
  for (const [, code] of worker.matchAll(/fail\(request, env, \d+, "(\w+)"\)/g)) assert.ok(code === "failed" || known[code], code);
  for (const key of [...Object.values(known), ...[...script.matchAll(/(?:showError|say)\("(\w+)"\)/g)].map((m) => m[1]), "failed"]) assert.ok(said.has(key), key);
});

test("the Worker answers this site, and only this site", () => {
  const config = read("contact-worker/wrangler.jsonc");
  assert.equal(config.match(/"ALLOWED_ORIGINS": "([^"]+)"/)[1], ORIGIN);
  assert.equal(config.match(/"TURNSTILE_HOSTNAMES": "([^"]+)"/)[1], new URL(ORIGIN).host);
  assert.equal(config.match(/"TO_EMAIL": "([^"]+)"/)[1], "walker@unreasonablypopular.com");
});
