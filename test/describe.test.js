// "Describe your trip": AI turns a sentence into a draft watch; our own code checks every value.
// No real AI calls here: a stand-in client returns what Claude might.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkTrip, describeTrip } from "../src/lib/describe.js";
import { allianceMembers } from "../site/app/airlines.js";
import { onRequestPost } from "../functions/api/describe.js";

const today = "2026-12-07";
const raw = (over = {}) => ({ kind: "route", from: "Denver", to: "Islamabad", flight: null, cabin: "business",
  dateFrom: "2027-03-20", dateTo: "2027-03-31", tripType: "round", maxPrice: 3000, airlineMode: "only", airlines: ["Star Alliance"], ...over });

test("airports are matched against our own airport list", () => {
  const { watch } = checkTrip(raw(), { today });
  assert.equal(watch.from.code, "DEN");
  assert.equal(watch.to.code, "ISB");
});

test("an airport we can't find is left blank with a note, never guessed", () => {
  const { watch, notes } = checkTrip(raw({ to: "Atlantis" }), { today });
  assert.equal(watch.to, null);
  assert.ok(notes.some((n) => /Atlantis/.test(n)));
});

test("an alliance becomes its member airlines; unknown airlines are dropped with a note", () => {
  const { watch } = checkTrip(raw(), { today });
  assert.deepEqual(watch.airlines, { mode: "only", codes: allianceMembers("Star Alliance") });
  const r = checkTrip(raw({ airlines: ["UA", "Pan Am"] }), { today });
  assert.deepEqual(r.watch.airlines.codes, ["UA"]);
  assert.ok(r.notes.some((n) => /Pan Am/.test(n)));
});

test("dates in the past, or a return before the start, are not used", () => {
  const past = checkTrip(raw({ dateFrom: "2026-01-01", dateTo: "2026-01-10" }), { today });
  assert.equal(past.watch.dateFrom, null);
  assert.equal(past.watch.dateTo, null);
  const backwards = checkTrip(raw({ dateTo: "2027-03-01" }), { today });
  assert.equal(backwards.watch.dateTo, null);
});

test("cabin, trip type and price are checked too", () => {
  const { watch } = checkTrip(raw({ cabin: "luxury", maxPrice: -5, tripType: "oneway" }), { today });
  assert.equal(watch.cabin, "business", "falls back to the default cabin");
  assert.equal(watch.target, null);
  assert.equal(watch.trip, "One way");
  assert.equal(checkTrip(raw(), { today }).watch.target, 3000);
});

const fakeClient = (reply) => ({ messages: { parse: async (req) => { fakeClient.last = req; return reply; } } });

test("describeTrip asks Claude for the fixed form shape and checks the answer", async () => {
  const client = fakeClient({ stop_reason: "end_turn", parsed_output: raw() });
  const r = await describeTrip({ text: "business Denver to Islamabad late March under $3000, Star Alliance only", client, model: "claude-opus-5-5", today });
  assert.equal(r.ok, true);
  assert.equal(r.watch.to.code, "ISB");
  assert.ok(fakeClient.last.output_config.format, "uses structured output");
  assert.match(fakeClient.last.system, /2026-12-07/, "tells Claude today's date");
});

test("a refusal or unreadable answer sends people to the form, without an error page", async () => {
  for (const reply of [{ stop_reason: "refusal", parsed_output: null }, { stop_reason: "end_turn", parsed_output: null }]) {
    const r = await describeTrip({ text: "fly me somewhere", client: fakeClient(reply), model: "m", today });
    assert.equal(r.ok, false);
    assert.match(r.message, /fill in the form/i);
  }
});

test("empty or very long descriptions are refused before any AI call", async () => {
  for (const text of ["", "x".repeat(301)]) {
    const r = await describeTrip({ text, client: fakeClient(null), model: "m", today });
    assert.equal(r.ok, false);
  }
});

const post = (body) => new Request("http://x/api/describe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

test("the AI is off until a key is added: the endpoint says so plainly", async () => {
  const res = await onRequestPost({ request: post({ text: "business Denver to London in May" }), env: {} });
  assert.equal(res.status, 503);
  assert.match((await res.json()).message, /isn't switched on yet/);
});

test("the endpoint refuses a bad request before doing anything", async () => {
  const res = await onRequestPost({ request: post({ text: "" }), env: {} });
  assert.equal(res.status, 400);
});
