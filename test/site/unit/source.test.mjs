// What the pages are built from: every language complete and in step with English, and the watch lists in step with
// the README. A mistake here breaks a page without any error at build time.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { ROOT, devices, faq, guideFamilies, guides, installGuide, languages, pro, read, releases, store, strings, watchFamilies, watches } from "../source.mjs";

const OPTIONAL = ["hero_scale", "pro_scale"]; // shrink a language's headings to fit
const LONG = ["install_md", "faq", "changelog"]; // English comes from the README
const tags = (s) => [...s.matchAll(/<(\/?\w+)|\s(?:href|target|rel|class)="[^"]*"/g)].map((m) => m[0]).sort();
const holes = (s) => (s.match(/%\w+%/g) || []).sort();

test("each language has its page, its strings and its watch-app folder", () => {
  assert.equal(new Set(languages.map((l) => l.code)).size, languages.length);
  assert.equal(new Set(languages.map((l) => l.hreflang)).size, languages.length);
  assert.deepEqual(readdirSync(join(ROOT, "_data/i18n")).sort(), languages.map((l) => `${l.code}.yml`).sort());
  assert.deepEqual(readdirSync(ROOT).filter((f) => /^index\..*html$/.test(f)).sort(), languages.map((l) => (l.code === "en" ? "index.html" : `index.${l.code}.html`)).sort());
  for (const { code, res } of languages) {
    const front = parse(read(code === "en" ? "index.html" : `index.${code}.html`).split("---")[1]);
    assert.equal(front.layout, "home", code);
    assert.equal(front.lang, code);
    if (code !== "en") assert.equal(front.permalink, `/${code}/`);
    assert.ok(existsSync(join(ROOT, `resources-${res}`)), `resources-${res}`);
  }
  const apps = readdirSync(ROOT).filter((f) => /^resources-[a-z]{3}$/.test(f)).map((f) => f.slice(10));
  assert.deepEqual(apps.sort(), languages.map((l) => l.res).sort(), "the site is in every language of the watch app");
});

test("every string a page asks for exists in English", () => {
  for (const file of ["_layouts", "_includes"].flatMap((dir) => readdirSync(join(ROOT, dir)).map((f) => `${dir}/${f}`))) {
    for (const [, key] of read(file).matchAll(/\be\.([a-z][a-z0-9_]*)/g)) assert.ok(key in strings.en, `${file}: ${key}`);
  }
  for (const card of pro.cards) for (const part of ["h", "p"]) assert.ok(strings.en[`pro_${card}_${part}`], `pro_${card}_${part}`);
});

for (const { code } of languages.filter((l) => l.code !== "en")) {
  const own = strings[code];

  test(`${code}: every string is translated, with its links, tags and placeholders`, () => {
    const extra = Object.keys(own).filter((k) => !(k in strings.en) && ![...OPTIONAL, ...LONG].includes(k));
    assert.deepEqual(extra, [], "strings English doesn't have");
    for (const [key, english] of Object.entries(strings.en)) {
      assert.ok(key in own, `${key} is missing, so it shows in English`);
      if (typeof english !== "string") continue;
      assert.equal(typeof own[key], "string", key);
      assert.ok(own[key].trim(), `${key} is empty`);
      assert.deepEqual(tags(own[key]), tags(english), key);
      assert.deepEqual(holes(own[key]), holes(english), key);
    }
    assert.equal(own.explore.length, strings.en.explore.length);
    for (const item of own.explore) assert.ok(item.t.trim() && item.d.trim());
  });

  test(`${code}: the setup guide has the README's families, anchors and steps`, () => {
    if (!own.install_md) return; // falls back to English
    const shape = (guide) => guideFamilies(guide).map((f) => ({ anchors: f.anchors, steps: f.steps }));
    assert.deepEqual(shape(own.install_md), shape(installGuide));
    assert.match(own.install_md, /<a name="install-phone-app"><\/a>/);
  });

  test(`${code}: questions and release notes are the README's`, () => {
    if (own.faq) {
      assert.equal(own.faq.length, faq.length);
      for (const { q, a } of own.faq) assert.ok(q.trim() && a.trim());
    }
    for (const version of Object.keys(own.changelog ?? {})) assert.ok(releases.includes(version), `${version} isn't in the README's changelog`);
  });
}

const leaves = (value, path = "") => (value && typeof value === "object" && !(value instanceof Date) ? Object.entries(value).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k)) : [[path, value]]);
// What a guide's text is made of: its headings, steps, bullets and links, in order
const shape = (markdown) => [...String(markdown).matchAll(/^(#{2,4}) |^(\d+)\. |^(- )|\]\((%\w+%[^)]*|[^)]+)\)/gm)].map((m) => m[1] ?? m[4] ?? (m[2] ? "step" : "bullet"));

for (const { code } of languages.filter((l) => l.code !== "en")) {
  test(`${code}: the guides have everything the English ones have`, () => {
    const english = Object.fromEntries(leaves(guides.en)), own = Object.fromEntries(leaves(guides[code]));
    assert.deepEqual(Object.keys(own).filter((k) => k !== "updated").sort(), Object.keys(english).filter((k) => k !== "updated").sort());
    for (const [key, value] of Object.entries(english)) {
      if (key === "updated") continue;
      assert.ok(own[key].trim(), key);
      assert.deepEqual(holes(own[key]), holes(value), key);
      assert.deepEqual(shape(own[key]).sort(), shape(value).sort(), key);
    }
  });
}

test("each guide has its page in every language", () => {
  const stubs = ["add-garmin-data-field.html", ...readdirSync(join(ROOT, "guides")).map((f) => `guides/${f}`)].map((f) => parse(read(f).split("---")[1]));
  const addresses = { steps: "garmin-walk-steps/", add: "add-garmin-data-field/" };
  const wanted = Object.entries(addresses).flatMap(([guide, slug]) => languages.map(({ code }) => `${guide} ${code} ${code === "en" ? "/" : `/${code}/`}${slug}`));
  assert.deepEqual(stubs.map((s) => `${s.guide} ${s.lang} ${s.permalink}`).sort(), wanted.sort());
});

test("the README has what the pages cut out of it", () => {
  assert.ok(guideFamilies(installGuide).length > 10);
  assert.ok(faq.length > 5);
  assert.ok(releases.length > 10);
  assert.ok(devices.length > 5);
});

test("every family of menus has a section in the README, and every section but the phone's has watches", () => {
  const anchors = guideFamilies(installGuide).map((f) => f.anchors.map((a) => a.replace("install-", "")));
  for (const family of Object.keys(watchFamilies)) assert.equal(anchors.filter((a) => a.includes(family)).length, 1, family);
  for (const own of anchors) assert.equal(own.filter((a) => a in watchFamilies).length, 1, own.join());
});

test("every supported watch is in the picker once, and no other", () => {
  assert.equal(new Set(watches).size, watches.length);
  const left = new Set(watches);
  for (const { family, models } of devices) {
    for (const model of models) {
      // "8 (43mm, 47mm)" is one watch in the picker, "fēnix 8"
      const name = model.replace(/ \((?:(?:\d+mm|MicroLED)(?:, )?)+\)$/, "");
      const found = [name, `${family} ${name}`, `Legacy Hero ${name}`, `Legacy Saga ${name}`].find((n) => left.delete(n));
      assert.ok(found, `${family} ${model} isn't in _data/install_watches.yml`);
    }
  }
  assert.deepEqual([...left], [], "in the picker but not in the README's Supported Devices");
  for (const watch of watches) assert.equal(watch, watch.trim());
});

test("the store figures and Walker Pro's facts make sense", () => {
  assert.ok(store.rating > 1 && store.rating <= 5);
  assert.ok(Number.isInteger(store.reviews) && store.reviews >= 600);
  assert.ok(Number.isInteger(store.downloads) && store.downloads >= 500000);
  assert.match(pro.store_url, /^https:\/\/apps\.garmin\.com\/apps\/[0-9a-f-]{36}$/);
  assert.match(pro.price, /^\$\d+\.\d\d$/);
});
