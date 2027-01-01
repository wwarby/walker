// The site's own source and data, as the tests read it: languages, strings, watches, and the README sections the
// pages are built from.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { parse } from "yaml";

export const ORIGIN = "https://walker.unreasonablypopular.com";
export const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const BUILT = join(ROOT, "_site");
export const read = (path) => readFileSync(join(ROOT, path), "utf8");

export const languages = parse(read("_data/languages.yml"));
export const strings = Object.fromEntries(languages.map(({ code }) => [code, parse(read(`_data/i18n/${code}.yml`))]));
// The guide pages' text (/garmin-walk-steps/ and /add-garmin-data-field/)
export const guides = Object.fromEntries(languages.map(({ code }) => [code, parse(read(`_data/guides/${code}.yml`))]));
export const pro = parse(read("_data/pro.yml"));
export const store = parse(read("_data/store.yml"));
// Family of menus -> its watches
export const watchFamilies = parse(read("_data/install_watches.yml"));
export const watches = Object.values(watchFamilies).flat();
export const addressOf = (code) => (code === "en" ? "/" : `/${code}/`);

// A string in a language, falling back to English as the pages do
export const text = (code, key) => strings[code][key] ?? strings.en[key];

const readme = read("README.md");
export const section = (from, to) => readme.split(`<a name="${from}"></a>`).at(-1).split(`<a name="${to}"></a>`)[0];
export const installGuide = section("install-watches", "faq");
export const faq = [...section("faq", "contact").matchAll(/^- \*\*(.+?)\*\*/gm)].map((m) => m[1]);
export const releases = [...section("changelog", "nothing-after-this").matchAll(/^- (\d[\d.]*)\s*$/gm)].map((m) => m[1]);
// [{ family: "fēnix", models: ["6", "6S", …] }]
export const devices = [...section("devices", "languages").matchAll(/^- \*\*(.+?):\*\* (.+)$/gm)].map(([, family, models]) => ({ family, models: models.trim().split(" / ") }));

// The families of an installation guide in Markdown: its anchors, heading and number of steps, in order
export function guideFamilies(markdown) {
  const families = [];
  let anchors = [];
  for (const line of markdown.split("\n")) {
    const anchor = line.match(/^<a name="([^"]+)"><\/a>\s*$/);
    if (anchor) anchors.push(anchor[1]);
    else if (line.startsWith("#### ")) {
      families.push({ anchors, heading: line.slice(5).trim(), steps: 0 });
      anchors = [];
    } else if (/^\d+\. /.test(line)) families.at(-1).steps++;
  }
  return families;
}
