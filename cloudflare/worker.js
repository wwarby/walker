// Answers what Cloudflare can't match to a file by itself, as GitHub Pages did while it served this site, so that every
// address people hold keeps working: /setup/ is setup/index.html, /setup goes on to /setup/, /page is page.html, and
// anything missing is 404.html. Pictures, scripts, styles and data are files at their own address: Cloudflare sends
// those itself, and this never runs. The same file serves every site; what differs is in each one's wrangler.jsonc.
// Paths are read decoded, and may hold a % of their own
const address = (url, path) => new URL(path.split("/").map(encodeURIComponent).join("/"), url.origin);
const file = (env, request, url, path) => env.ASSETS.fetch(new Request(address(url, path), { method: request.method, headers: request.headers }));

// The file, or the part of it asked for: Cloudflare itself sends whole files only, and Safari won't play a video from a
// server that can't send part of one
async function send(request, response) {
  const asked = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  const headers = new Headers(response.headers);
  headers.set("accept-ranges", "bytes");
  if (headers.get("content-type") === "text/html") headers.set("content-type", "text/html; charset=utf-8");
  if (response.status !== 200 || request.method !== "GET" || !asked || (!asked[1] && !asked[2])) return new Response(response.body, { status: response.status, headers });
  const whole = await response.arrayBuffer();
  const size = whole.byteLength;
  const start = asked[1] ? Number(asked[1]) : Math.max(0, size - Number(asked[2]));
  const end = asked[1] && asked[2] ? Math.min(Number(asked[2]), size - 1) : size - 1;
  headers.delete("content-length");
  if (start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  headers.set("content-range", `bytes ${start}-${end}/${size}`);
  return new Response(whole.slice(start, end + 1), { status: 206, headers });
}

export default {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
    const url = new URL(request.url);
    let path;
    try {
      path = decodeURIComponent(url.pathname).replace(/\/{2,}/g, "/");
    } catch {
      return new Response("Bad request", { status: 400 });
    }

    if (path.endsWith("/")) {
      const index = await file(env, request, url, `${path}index.html`);
      if (index.status !== 404) return send(request, index);
    } else {
      for (const name of [path, `${path}.html`]) {
        const found = await file(env, request, url, name);
        if (found.status !== 404) return send(request, found);
      }
      const folder = await env.ASSETS.fetch(new Request(address(url, `${path}/index.html`), { method: "HEAD" }));
      if (folder.ok) {
        // The whole address, so that //elsewhere.example can never lead off the site
        const to = address(url, `${path}/`);
        to.search = url.search;
        return Response.redirect(to.href, 301);
      }
    }

    // Without the visitor's own headers: an If-None-Match for another page must not turn this into a 304
    const missing = await env.ASSETS.fetch(new Request(new URL("/404.html", url.origin), { method: request.method }));
    const headers = new Headers(missing.headers);
    headers.set("content-type", "text/html; charset=utf-8");
    headers.delete("cache-control");
    return new Response(missing.status === 200 ? missing.body : "Not found", { status: 404, headers });
  },
};
