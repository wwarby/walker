// The Walker website's contact form Worker, at walker-api.unreasonablypopular.com. One route: POST /contact.
//
// Multipart form data from the "Get in touch" form (_layouts/home.html, assets/site/contact.js).
// Fields: name (optional), email, watch (optional), message, attachment (0 to 5 files), cf-turnstile-response, page,
// and "website", a honeypot that people never see. Replies are JSON: { ok: true } or { ok: false, error } where error
// is one of the codes the page knows (captcha, invalid, too_big, rate, failed). The page turns those codes into text
// in the visitor's language, so the Worker itself never sends words to people.
import { Buffer } from "node:buffer";

export const LIMITS = {
  name: 100,
  email: 254,
  watch: 100,
  message: 10000,
  files: 5,
  // Resend takes up to 40 MB per email once attachments are base64 encoded. Keep well under it, and under the
  // CPU time a Worker gets for encoding them.
  totalBytes: 10 * 1024 * 1024,
};

// Kinds of file people send with a support question: photos and screenshots, screen recordings, PDFs, logs,
// activity files (FIT, GPX, TCX) and zips of those.
export const ALLOWED_EXTENSIONS = new Set([
  "jpg", "jpeg", "png", "gif", "webp", "heic", "heif", "bmp", "tif", "tiff",
  "mp4", "mov", "m4v", "webm",
  "pdf", "txt", "log", "csv", "json",
  "fit", "gpx", "tcx", "zip",
]);

const EMAIL = /^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[^\s@<>"(),;:]{2,}$/;

function list(value) {
  return (value || "").split(",").map((s) => s.trim()).filter(Boolean);
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const headers = { Vary: "Origin" };
  if (list(env.ALLOWED_ORIGINS).includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return headers;
}

function reply(request, env, status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...corsHeaders(request, env) },
  });
}

const fail = (request, env, status, error) => reply(request, env, status, { ok: false, error });

function text(form, key, max) {
  const value = form.get(key);
  if (typeof value !== "string") return "";
  // Strip control characters other than tab and newline, and normalise line endings
  return value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, max + 1);
}

function oneLine(value) {
  return value.replace(/\s+/g, " ").trim();
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function safeFilename(name, index) {
  const cleaned = oneLine(String(name || "")).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(-120);
  return cleaned || `attachment-${index + 1}`;
}

export async function verifyTurnstile(token, ip, env, fetcher = fetch) {
  if (!token || token.length > 2048) return false;
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);
  const response = await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  if (!response.ok) return false;
  const result = await response.json();
  if (!result.success) return false;
  const hostnames = list(env.TURNSTILE_HOSTNAMES);
  return hostnames.length === 0 || hostnames.includes(result.hostname);
}

function emailBodies({ name, email, watch, message, files, meta }) {
  const from = name ? `${name} <${email}>` : email;
  const lines = [
    `From: ${from}`,
    `Watch: ${watch || "not given"}`,
    "",
    message,
    "",
    "--",
    files.length ? `Attachments: ${files.map((f) => f.filename).join(", ")}` : "No attachments",
    `Page: ${meta.page || "unknown"}`,
    `Browser: ${meta.userAgent || "unknown"}`,
    `Country: ${meta.country || "unknown"}`,
  ];
  const row = (label, value) =>
    `<tr><td style="padding:2px 12px 2px 0;color:#666;vertical-align:top">${label}</td><td style="padding:2px 0">${value}</td></tr>`;
  // Percent-encode the address so characters such as ? and & can't add mailto fields (a hidden Bcc, say)
  const link = `<a href="mailto:${encodeURIComponent(email).replace("%40", "@")}">${escapeHtml(email)}</a>`;
  const html = `<!doctype html><html><body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.5;color:#111">
<table style="border-collapse:collapse;margin-bottom:16px">
${row("From", name ? `${escapeHtml(name)} &lt;${link}&gt;` : link)}
${row("Watch", escapeHtml(watch || "not given"))}
</table>
<div style="white-space:pre-wrap;border-left:3px solid #2bd666;padding:4px 0 4px 14px">${escapeHtml(message)}</div>
<p style="margin-top:20px;font-size:12px;color:#777">${files.length ? `Attachments: ${files.map((f) => escapeHtml(f.filename)).join(", ")}<br>` : ""}
Page: ${escapeHtml(meta.page || "unknown")}<br>Browser: ${escapeHtml(meta.userAgent || "unknown")}<br>Country: ${escapeHtml(meta.country || "unknown")}</p>
</body></html>`;
  return { text: lines.join("\n"), html };
}

// The request body, or null (with the upload cancelled) as soon as it passes maxBytes
async function readLimited(request, maxBytes) {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function handleContact(request, env, fetcher = fetch) {
  const ip = request.headers.get("CF-Connecting-IP") || "";
  if (env.LIMITER) {
    const { success } = await env.LIMITER.limit({ key: ip || "unknown" });
    if (!success) return fail(request, env, 429, "rate");
  }

  const maxBytes = LIMITS.totalBytes + 1024 * 1024;
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > maxBytes) return fail(request, env, 413, "too_big");
  // Content-Length can be missing or wrong, so count the bytes too, and stop reading once there are too many
  const body = await readLimited(request, maxBytes);
  if (body === null) return fail(request, env, 413, "too_big");

  let form;
  try {
    form = await new Response(body, { headers: { "Content-Type": request.headers.get("Content-Type") || "" } }).formData();
  } catch {
    return fail(request, env, 400, "invalid");
  }

  // Bots fill in every field; people never see this one
  if (text(form, "website", 200)) return reply(request, env, 200, { ok: true });

  if (!(await verifyTurnstile(text(form, "cf-turnstile-response", 4096), ip, env, fetcher))) {
    return fail(request, env, 403, "captcha");
  }

  const name = oneLine(text(form, "name", LIMITS.name));
  const email = oneLine(text(form, "email", LIMITS.email));
  const watch = oneLine(text(form, "watch", LIMITS.watch));
  const message = text(form, "message", LIMITS.message);
  if (name.length > LIMITS.name) return fail(request, env, 400, "invalid");
  if (!EMAIL.test(email) || email.length > LIMITS.email) return fail(request, env, 400, "invalid");
  if (watch.length > LIMITS.watch) return fail(request, env, 400, "invalid");
  if (!message || message.length > LIMITS.message) return fail(request, env, 400, "invalid");

  const uploads = form.getAll("attachment").filter((f) => typeof f === "object" && f && f.size > 0);
  if (uploads.length > LIMITS.files) return fail(request, env, 413, "too_big");
  const total = uploads.reduce((sum, f) => sum + f.size, 0);
  if (total > LIMITS.totalBytes) return fail(request, env, 413, "too_big");
  const files = [];
  for (const [index, file] of uploads.entries()) {
    const filename = safeFilename(file.name, index);
    const extension = filename.includes(".") ? filename.split(".").pop().toLowerCase() : "";
    if (!ALLOWED_EXTENSIONS.has(extension)) return fail(request, env, 400, "invalid");
    const content = Buffer.from(await file.arrayBuffer()).toString("base64");
    files.push({ filename, content });
  }

  const meta = {
    page: oneLine(text(form, "page", 300)),
    userAgent: oneLine((request.headers.get("User-Agent") || "").slice(0, 300)),
    country: request.cf?.country || "",
  };
  const { text: bodyText, html } = emailBodies({ name, email, watch, message, files, meta });
  const subject = `${env.APP_NAME || "Walker"}: ${name || email}${watch ? ` (${watch})` : ""}`.slice(0, 200);

  const response = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.FROM_EMAIL,
      to: list(env.TO_EMAIL),
      reply_to: email,
      subject,
      text: bodyText,
      html,
      attachments: files,
    }),
  });
  if (!response.ok) {
    console.error("Resend refused the email", response.status, (await response.text()).slice(0, 500));
    return fail(request, env, 502, "failed");
  }
  return reply(request, env, 200, { ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/contact") return new Response("Not found", { status: 404 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    if (request.method !== "POST") return fail(request, env, 405, "invalid");
    const origin = request.headers.get("Origin") || "";
    if (!list(env.ALLOWED_ORIGINS).includes(origin)) return fail(request, env, 403, "invalid");
    try {
      return await handleContact(request, env);
    } catch (error) {
      console.error("Contact form error", error?.stack || error);
      return fail(request, env, 500, "failed");
    }
  },
};
