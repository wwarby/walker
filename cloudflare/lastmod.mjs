// Gives every page in the built sitemap the day its words last changed: node lastmod.mjs <folder of the built site>
// Google ignores sitemap dates unless they are true, and a build date never is. So each build compares every page with
// /lastmod.json, which the live site carries from its last build: same words, same date; new words, today. Nothing to
// keep by hand or commit. Numbers don't count (prices, years), nor do menus, footers, styles and scripts.
// A page seen for the first time keeps a date its sitemap template gave it, if that isn't the build's, or gets today's;
// on a site's first run, that is the day in LASTMOD_FIRST, if set.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const KEY = "5d1c7e0b9a3f4e62b8d07c41f6a92e35"; // IndexNow's, public by design: it proves to Bing and others that the site is ours

export function words(html) {
  const one = (re) => re.exec(html)?.[1] ?? "";
  const data = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].replace(/"date(Modified|Published)"\s*:\s*"[^"]*",?/g, ""));
  const body = (/<body[\s\S]*<\/body>/i.exec(html)?.[0] ?? html)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|svg|nav|header|footer|template|select|noscript)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<img\b[^>]*>/gi, (tag) => ` ${/\balt="([^"]*)"/.exec(tag)?.[1] ?? ""} `)
    .replace(/<[^>]+>/g, " ");
  const title = one(/<title[^>]*>([\s\S]*?)<\/title>/i), description = one(/<meta[^>]*name="description"[^>]*content="([^"]*)"/i);
  return [title, description, ...data, body].join("\n").replace(/\p{Nd}[\p{Nd}.,\u00a0\u202f ]*/gu, "0").replace(/\s+/g, " ").trim();
}
export const mark = (html) => createHash("sha256").update(words(html)).digest("hex").slice(0, 12);

/** What the live site's last build wrote; {} when it has never had one; null when it can't be read. */
export function live(origin) {
  for (let go = 0; go < 3; go++) {
    try {
      const out = execFileSync("curl", ["-sS", "-m", "20", "-w", "\n%{http_code}", `${origin}/lastmod.json?${Date.now()}`], { encoding: "utf8", maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"] });
      const cut = out.lastIndexOf("\n"), code = out.slice(cut + 1);
      if (code === "404") return {};
      if (code === "200") return JSON.parse(out.slice(0, cut));
    } catch { /* try again */ }
  }
  return null;
}

const fileOf = (root, path) => [path.endsWith("/") ? `${path}index.html` : path, `${path}.html`, `${path}/index.html`].map((p) => root + p).find((p) => /\.html$/.test(p) && existsSync(p));

export function date(root, xml, before, today, first = today) {
  const ledger = {}, missing = [], isFirst = !Object.keys(before).length;
  const dated = xml.replace(/<url>[\s\S]*?<\/url>/g, (entry) => {
    const loc = /<loc>\s*([^<\s]+)\s*<\/loc>/.exec(entry)[1];
    const path = new URL(loc).pathname, file = fileOf(root, decodeURIComponent(path));
    if (!file) { missing.push(loc); return entry; }
    const now = mark(readFileSync(file, "utf8")), was = before[path];
    const given = /<lastmod>\s*(\d{4}-\d\d-\d\d)/.exec(entry)?.[1];
    const day = was ? (was[0] === now ? was[1] : today) : given && given < today ? given : isFirst ? first : today;
    ledger[path] = [now, day];
    return entry.replace(/\s*<lastmod>[^<]*<\/lastmod>/, "").replace(/<\/loc>/, `</loc><lastmod>${day}</lastmod>`);
  });
  return { dated, ledger, missing };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const root = process.argv[2].replace(/\/$/, ""), xml = readFileSync(`${root}/sitemap.xml`, "utf8");
  const origin = new URL(/<loc>\s*([^<\s]+)/.exec(xml)[1]).origin, today = new Date().toISOString().slice(0, 10);
  const before = process.env.LASTMOD_FROM ? JSON.parse(readFileSync(process.env.LASTMOD_FROM, "utf8")) : live(origin);
  if (!readdirSync(root).some((name) => /^[0-9a-f]{32}\.txt$/.test(name))) writeFileSync(`${root}/${KEY}.txt`, KEY);
  if (!before) {
    // Live, that would forget every date. Offline on a computer, it only means a sitemap without dates
    console.error(`Can't read ${origin}/lastmod.json, so the sitemap has no dates`);
    writeFileSync(`${root}/sitemap.xml`, xml.replace(/\s*<lastmod>[^<]*<\/lastmod>/g, ""));
    process.exit(process.env.WORKERS_CI ? 1 : 0);
  }
  const { dated, ledger, missing } = date(root, xml, before, today, process.env.LASTMOD_FIRST);
  if (missing.length) { console.error(`In the sitemap but not in the site: ${missing.slice(0, 5).join(" ")}`); process.exit(1); }
  writeFileSync(`${root}/sitemap.xml`, dated);
  writeFileSync(`${root}/lastmod.json`, JSON.stringify(ledger).replace(/\],/g, "],\n"));
  const fresh = Object.values(ledger).filter(([, day]) => day === today).length;
  console.log(`Sitemap: ${Object.keys(ledger).length} pages, ${fresh} dated today`);
}
