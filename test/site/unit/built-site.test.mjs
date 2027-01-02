// The built site in _site, the very files that go live: every link, script and picture is there, and every page is
// sound HTML in the right language. Covers whatever pages the build made, so a new one is tested without a change here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { HtmlValidate } from "html-validate";
import { JSDOM } from "jsdom";
import { BUILT, ORIGIN, addressOf, devices, faq, languages, pro, releases, store, text, watchFamilies } from "../source.mjs";

assert.ok(existsSync(join(BUILT, "index.html")), "No built site in _site: run test/site.sh");
const files = readdirSync(BUILT, { recursive: true }).map(String).filter((f) => statSync(join(BUILT, f)).isFile());
const pages = files.filter((f) => f.endsWith(".html"));
const html = Object.fromEntries(pages.map((f) => [f, readFileSync(join(BUILT, f), "utf8")]));
const dom = Object.fromEntries(pages.map((f) => [f, new JSDOM(html[f]).window.document]));
const indexable = pages.filter((f) => f !== "404.html");
const homes = languages.map((l) => ({ ...l, file: `${addressOf(l.code).slice(1)}index.html` }));
const pathOf = (file) => `/${file.replace(/index\.html$/, "")}`;
const languageOf = (file) => languages.find((l) => l.code === file.split("/")[0]) ?? languages.find((l) => l.code === "en");
const all = (doc, selector) => [...doc.querySelectorAll(selector)];

// The file GitHub Pages serves for an address on the site, or null. Letter case counts there
function served(path) {
  path = decodeURIComponent(path).slice(1);
  const file = path === "" || path.endsWith("/") ? `${path}index.html` : path;
  return files.includes(file) ? file : null;
}

test("there's a home page in every language, and the 404 page", () => {
  for (const { file } of homes) assert.ok(html[file], file);
  assert.ok(html["404.html"]);
});

test("the build left nothing unfinished in the text", () => {
  for (const [file, doc] of Object.entries(dom)) {
    assert.doesNotMatch(html[file], /\{\{|\{%|Liquid (?:error|syntax)|<!-- ?TODO/, file);
    const copy = doc.body.cloneNode(true);
    // %watch% is filled in by the script
    all(copy, "[data-pick-result], [data-label-show-all]").forEach((el) => { el.removeAttribute("data-pick-result"); el.removeAttribute("data-label-show-all"); });
    assert.doesNotMatch(copy.innerHTML + doc.head.innerHTML, /%[a-z_]{3,}%/, `${file} has a placeholder nobody filled in`);
    all(copy, "script, style").forEach((el) => el.remove());
    assert.doesNotMatch(copy.textContent, /\*\*|\]\(http|&(?:amp|lt|gt|quot|#39);|\bundefined\b/, `${file} shows markup as text`);
  }
});

test("every page is valid HTML", async () => {
  const validator = new HtmlValidate({
    extends: ["html-validate:standard"],
    rules: {
      // Matters of style, not errors
      "attribute-boolean-style": "off", "attribute-empty-style": "off", "doctype-style": "off", "no-inline-style": "off", "no-trailing-whitespace": "off",
      "long-title": "off", "void-style": "off", "script-type": "off", "tel-non-breaking": "off", "no-implicit-button-type": "error", "require-sri": "off",
    },
  });
  // Each fault once, with the first page that has it
  const wrong = new Map();
  for (const file of pages) {
    const { results } = await validator.validateString(html[file], file);
    for (const m of results.flatMap((r) => r.messages)) {
      // The README's <a name="…"> markers, which GitHub needs in that form
      if (m.ruleId === "no-deprecated-attr" && m.message.includes('"name"')) continue;
      const fault = `${m.ruleId}: ${m.message}`;
      if (!wrong.has(fault)) wrong.set(fault, `${file}:${m.line}`);
    }
  }
  assert.deepEqual([...wrong], []);
});

test("every link, script, style and picture on every page exists, and so does every #place linked to", () => {
  for (const [file, doc] of Object.entries(dom)) {
    const addresses = all(doc, "[href], [src]").map((el) => el.getAttribute("href") ?? el.getAttribute("src"));
    for (const el of all(doc, "[srcset], [imagesrcset]")) addresses.push(...(el.getAttribute("srcset") ?? el.getAttribute("imagesrcset")).split(",").map((s) => s.trim().split(/\s+/)[0]));
    for (const el of all(doc, "meta[content^='https://walker.unreasonablypopular.com']")) addresses.push(el.content);
    for (const el of all(doc, "option[value^='/']")) addresses.push(el.value);
    for (const address of addresses) {
      assert.ok(address, `${file} has an empty address`);
      if (/^(?:mailto|data):/.test(address)) continue;
      const url = new URL(address, ORIGIN + pathOf(file));
      assert.equal(url.protocol, "https:", `${file} links to ${address}`);
      if (url.origin !== ORIGIN) continue;
      const target = served(url.pathname);
      assert.ok(target, `${file} links to ${address}`);
      const place = decodeURIComponent(url.hash.slice(1));
      if (place && dom[target]) assert.ok(dom[target].getElementById(place) || dom[target].getElementsByName(place).length, `${file} links to ${address}`);
    }
  }
});

test("every picture and font the styles use exists", () => {
  const styles = files.filter((f) => f.endsWith(".css")).map((f) => [f, readFileSync(join(BUILT, f), "utf8")]);
  for (const [file, doc] of Object.entries(dom)) styles.push([file, all(doc, "style").map((s) => s.textContent).join("\n")]);
  for (const [file, css] of styles) {
    for (const [, address] of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      if (/^(?:data:|#)/.test(address)) continue;
      const url = new URL(address, `${ORIGIN}/${posix.dirname(file)}/`);
      if (url.origin === ORIGIN) assert.ok(served(url.pathname), `${file} uses ${address}`);
    }
  }
});

test("the page's own fonts have every letter it shows in their alphabets", () => {
  const css = dom["index.html"].querySelector("style").textContent + dom["index.html"].querySelector("head").innerHTML;
  const covered = new Set();
  for (const [, face] of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    if (!/"Inter"/.test(face)) continue;
    for (const [, from, to] of face.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/gi)) for (let c = parseInt(from, 16); c <= parseInt(to ?? from, 16); c++) covered.add(c);
  }
  assert.ok(covered.size > 500);
  const missing = new Map();
  for (const file of indexable) {
    const copy = dom[file].body.cloneNode(true);
    all(copy, "script, style, noscript").forEach((el) => el.remove());
    for (const letter of copy.textContent.normalize("NFC")) if (/[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u.test(letter) && !covered.has(letter.codePointAt(0))) missing.set(letter, file);
  }
  assert.deepEqual([...missing], []);
});

test("nothing is loaded from another site but the usage script", () => {
  for (const [file, doc] of Object.entries(dom)) {
    const loaded = all(doc, "script[src], link[rel=stylesheet], link[rel=preload], link[rel=preconnect], img, source, iframe").map((el) => el.getAttribute("src") ?? el.getAttribute("href") ?? "");
    assert.deepEqual(loaded.filter((a) => /^(?:https?:)?\/\//.test(a) && a !== "https://i.unreasonablypopular.com/s.js"), [], file);
    assert.doesNotMatch(html[file], /fonts\.(?:googleapis|gstatic)\.com/, file);
  }
});

test("each page says which language it's in, and which way it reads", () => {
  for (const file of indexable) {
    const { hreflang, dir } = languageOf(file);
    assert.equal(dom[file].documentElement.lang, hreflang, file);
    assert.equal(dom[file].documentElement.dir || "ltr", dir ?? "ltr", file);
    for (const menu of all(dom[file], "[data-lang-menu]")) {
      assert.equal(menu.options.length, languages.length, file);
      assert.equal(menu.selectedOptions[0].dataset.code, languageOf(file).code, file);
    }
  }
});

test("search engines are told one address per page, and each language's version of it", () => {
  const listed = [...readFileSync(join(BUILT, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(listed)].sort(), indexable.map((f) => ORIGIN + pathOf(f)).sort());
  assert.match(readFileSync(join(BUILT, "robots.txt"), "utf8"), /^Sitemap: https:\/\/walker\.unreasonablypopular\.com\/sitemap\.xml$/m);
  for (const file of indexable) {
    const own = ORIGIN + pathOf(file);
    assert.deepEqual(all(dom[file], "link[rel=canonical]").map((l) => l.href), [own], file);
    const versions = all(dom[file], "link[rel=alternate][hreflang]").map((l) => [l.hreflang ?? l.getAttribute("hreflang"), l.href]);
    assert.equal(new Set(versions.map(([l]) => l)).size, versions.length, file);
    assert.ok(versions.some(([l, href]) => l === languageOf(file).hreflang && href === own), `${file} doesn't list itself`);
    assert.ok(versions.some(([l]) => l === "x-default"), file);
    for (const [, href] of versions) {
      const back = all(dom[served(new URL(href).pathname)], "link[rel=alternate][hreflang]").map((l) => l.href);
      assert.ok(back.includes(own), `${href} doesn't link back to ${own}`);
    }
    assert.doesNotMatch(dom[file].querySelector("meta[name=robots]")?.content ?? "", /noindex/, file);
  }
  assert.match(dom["404.html"].querySelector("meta[name=robots]").content, /noindex/);
});

test("every page has its own title, description, one main heading and readable structured data", () => {
  const titles = new Map();
  for (const file of indexable) {
    const title = dom[file].title.trim();
    assert.match(title, /Walker/, file);
    assert.ok(title.length <= 60, `${file}: ${title.length} letters in the title`);
    const about = dom[file].querySelector("meta[name=description]").content;
    assert.ok(about.length > 40 && about.length <= 160, `${file}: ${about.length} letters in the description`);
    assert.equal(dom[file].querySelectorAll("h1").length, 1, file);
    const same = `${languageOf(file).code} ${title}`;
    assert.ok(!titles.has(same), `${file} has the same title as ${titles.get(same)}`);
    titles.set(same, file);
    const data = all(dom[file], "script[type='application/ld+json']").map((s) => JSON.parse(s.textContent));
    assert.ok(data.length, file);
    for (const d of data) assert.equal(d["@context"], "https://schema.org", file);
  }
});

test("links that open a new tab don't hand it this one", () => {
  for (const [file, doc] of Object.entries(dom)) {
    for (const link of all(doc, "a[target=_blank]")) assert.match(link.rel, /noopener/, `${file}: ${link.href}`);
  }
});

test("every home page shows the README's watches, questions and releases, and today's figures", () => {
  const models = devices.reduce((n, d) => n + d.models.length, 0);
  for (const { code, file } of homes) {
    const doc = dom[file];
    assert.deepEqual(all(doc, "[data-family]").map((f) => [f.dataset.family, all(f, "li").map((li) => li.textContent)]), devices.map((d) => [d.family, d.models]), file);
    assert.equal(all(doc, "#faq details").length, faq.length, file);
    assert.deepEqual(all(doc, "#changelog .release .v").map((v) => v.textContent), releases.map((v) => `v${v}`), file);
    for (const notes of all(doc, "#changelog .release-notes")) assert.ok(notes.querySelector("li"), `${file}: a release with no notes`);
    assert.ok(doc.querySelector(".hero-pills").textContent.includes(releases[0]), file);
    assert.ok(doc.querySelector(".rating").textContent.includes(String(store.rating).replace(".", text(code, "decimal"))), file);
    assert.ok(doc.querySelector("#pro").textContent.includes(pro.price), file);
    assert.ok(doc.querySelector(".stats").textContent.includes(`${Math.floor(models / 10) * 10}+`), file);
    assert.deepEqual(JSON.parse(doc.querySelector("[data-guide-watches]").textContent), watchFamilies, file);
    const regions = all(doc, "[data-explore] [data-region]").map((b) => b.dataset.region);
    assert.equal(regions.length, 9, file);
    for (const r of regions) assert.ok(doc.querySelector(`.watch--explore [data-r="${r}"]`), `${file}: nothing to light up for ${r}`);
    const app = JSON.parse(doc.querySelector("script[type='application/ld+json']").textContent)["@graph"].find((n) => n["@type"].includes?.("SoftwareApplication") || n["@type"] === "SoftwareApplication");
    assert.equal(app.softwareVersion, releases[0], file);
  }
});

test("every page reports its errors, from the first moment", () => {
  for (const [file, doc] of Object.entries(dom)) {
    const scripts = all(doc, "script:not([type]), script[type=module], script[type='text/javascript']");
    assert.match(scripts[0].textContent, /usageErrors/, `${file}: the error catcher comes before every other script`);
    const reporter = doc.querySelector("script[src='https://i.unreasonablypopular.com/s.js']");
    assert.equal(reporter?.dataset.site, "walker-site", file);
    assert.ok(reporter.hasAttribute("data-errors"), file);
    assert.match(reporter.dataset.version, /^\d{8}$/, file);
  }
});

test("nothing internal is published", () => {
  for (const file of files) {
    assert.doesNotMatch(file, /\.(?:mc|jungle|prg|iq|md|py|sh|mjs|yml|toml|jsonc)$|(?:^|\/)(?:package(?:-lock)?\.json|node_modules|contact-worker|test|docs|source|resources)(?:\/|$)/, file);
    if (/\.(?:html|js|css|xml|txt)$/.test(file)) assert.doesNotMatch(readFileSync(join(BUILT, file), "utf8"), /@gmail\.com|re_[A-Za-z0-9]{16,}/i, file);
  }
});
