// GET /admin
// Private list of who joined. Protected by ADMIN_SECRET (set in .dev.vars locally,
// and as an encrypted secret on Cloudflare). If no secret is set, nobody gets in.

const MIN_SECRET_LENGTH = 16;

const PRIVATE_HEADERS = {
  "cache-control": "no-store",
  "x-robots-tag": "noindex, nofollow",
  "referrer-policy": "no-referrer",
};

function denied() {
  return new Response("This page is private.", {
    status: 401,
    headers: { ...PRIVATE_HEADERS, "www-authenticate": 'Basic realm="Cabin Window waitlist", charset="UTF-8"' },
  });
}

async function sameSecret(given, expected) {
  // Compare hashes byte by byte so the time taken does not hint at the secret.
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(given)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function passwordFrom(request) {
  const header = request.headers.get("authorization") || "";
  if (!header.startsWith("Basic ")) return null;
  try {
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(header.slice(6)), (c) => c.charCodeAt(0)));
    const colon = decoded.indexOf(":");
    return colon === -1 ? null : decoded.slice(colon + 1);
  } catch {
    return null;
  }
}

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export async function onRequestGet({ request, env }) {
  const secret = env.ADMIN_SECRET;
  if (typeof secret !== "string" || secret.length < MIN_SECRET_LENGTH) return denied();
  const given = passwordFrom(request);
  if (given === null || !(await sameSecret(given, secret))) return denied();

  const { results } = await env.DB
    .prepare("SELECT email, airport, plan, created_at FROM waitlist ORDER BY created_at DESC")
    .all();

  const count = `${results.length} ${results.length === 1 ? "person" : "people"}`;
  const PLAN_NAMES = { free: "Free", plus: "Plus", pro: "Pro", unsure: "Not sure", "": "No answer" };
  const tally = Object.keys(PLAN_NAMES).map((k) => `${PLAN_NAMES[k]}: ${results.filter((r) => (r.plan || "") === k).length}`).join(" · ");
  const items = results.length
    ? results.map((r) => `
      <li class="card">
        <span class="email">${escape(r.email)}</span>
        <span class="meta">${r.airport ? escape(r.airport) : "No airport given"} · ${escape(PLAN_NAMES[r.plan || ""] ?? r.plan)} · joined ${escape(r.created_at.slice(0, 16).replace("T", " "))} UTC</span>
      </li>`).join("")
    : `<li class="card"><span class="meta">Nobody has joined yet.</span></li>`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Waitlist (private)</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@700&display=swap">
<style>
  body { margin:0; background:#0E1420; color:#F2F4F8; font:16px/1.5 Inter, system-ui, sans-serif; }
  main { max-width:720px; margin:0 auto; padding:28px 16px 56px; display:grid; gap:16px; }
  h1 { font-family:"Space Grotesk", sans-serif; font-size:30px; margin:0; }
  p { margin:0; color:#A9B4C6; }
  ul { list-style:none; margin:0; padding:0; display:grid; gap:10px; }
  .card { background:#18202F; border:1px solid #263146; border-radius:14px; padding:14px 16px; display:grid; gap:2px; }
  .email { font-weight:600; overflow-wrap:anywhere; }
  .meta { color:#A9B4C6; font-size:14px; }
  .tally { color:#E8B34B; font-weight:600; font-size:15px; }
</style>
</head>
<body>
<main>
  <h1>Waitlist</h1>
  <p>${count} joined. Newest first. Private page.</p>
  <p class="tally">Plan they'd pick: ${tally}</p>
  <ul>${items}
  </ul>
</main>
</body>
</html>`;

  return new Response(html, { headers: { ...PRIVATE_HEADERS, "content-type": "text/html; charset=utf-8" } });
}
