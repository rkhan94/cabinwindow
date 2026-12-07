// POST /api/waitlist
// Saves exactly four things: email, home airport, the plan they'd pick (optional), and the time they joined.
// Sends nothing to anyone.

const EMAIL = /^[^\s@<>()",;:\\[\]]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
const MAX_EMAIL = 254;
const MAX_AIRPORT = 40;
const PLANS = new Set(["", "free", "plus", "pro", "unsure"]);

function reply(status, message) {
  return new Response(JSON.stringify({ message }), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function readBody(request) {
  const type = request.headers.get("content-type") || "";
  try {
    if (type.includes("application/json")) return await request.json();
    if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
      return Object.fromEntries(await request.formData());
    }
  } catch {
    return null;
  }
  return null;
}

export async function onRequestPost({ request, env }) {
  const body = await readBody(request);
  if (!body || typeof body !== "object") return reply(400, "Enter a valid email address.");

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > MAX_EMAIL || !EMAIL.test(email)) {
    return reply(400, "Enter a valid email address.");
  }

  const airport = typeof body.airport === "string" ? body.airport.trim().toUpperCase() : "";
  if (airport.length > MAX_AIRPORT) {
    return reply(400, `Keep the home airport under ${MAX_AIRPORT} characters, for example DEN.`);
  }

  const plan = typeof body.plan === "string" ? body.plan.trim().toLowerCase() : "";
  if (!PLANS.has(plan)) return reply(400, "Pick one of the plans, or leave it blank.");

  const result = await env.DB
    .prepare("INSERT INTO waitlist (email, airport, plan, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING")
    .bind(email, airport, plan, new Date().toISOString())
    .run();

  if (result.meta.changes === 0) return reply(409, "That email is already on the list.");
  return reply(201, "You're on the list.");
}
