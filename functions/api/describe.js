// POST /api/describe  { text }
// Turns a one-sentence trip description into a draft watch, using Claude.
// OFF until the owner approves an Anthropic account and adds ANTHROPIC_API_KEY as a secret.
// The sentence is sent to Anthropic to be read; we do not store it.
import Anthropic from "@anthropic-ai/sdk";
import { describeTrip, MAX_TEXT } from "../../src/lib/describe.js";

const reply = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});
const FORM = "Fill in the form below instead.";

export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch { body = null; }
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (text.length < 3 || text.length > MAX_TEXT) {
    return reply(400, { message: `Describe your trip in one sentence, up to ${MAX_TEXT} characters.` });
  }
  if (!env.ANTHROPIC_API_KEY) return reply(503, { message: `The trip helper isn't switched on yet. ${FORM}` });

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 20_000 });
  try {
    const result = await describeTrip({
      text, client,
      model: env.CLAUDE_MODEL || "claude-opus-5-5", // the owner picks the model when he approves the cost
      today: new Date().toISOString().slice(0, 10),
    });
    return reply(result.ok ? 200 : 422, result);
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return reply(429, { message: `The trip helper is busy. Try again in a minute, or ${FORM.toLowerCase()}` });
    if (err instanceof Anthropic.APIError) return reply(502, { message: `The trip helper isn't answering right now. ${FORM}` });
    throw err;
  }
}
