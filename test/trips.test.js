// Trips: flights you're booked on. Live map (tracer), airport security lines, upgrade watch.
// All on sample data until a licensed source is approved for each.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { flightProgress, securityWait, nextCabin, upgradePhase, upgradeGap } from "../site/app/trips.js";
import { TRIPS, AIRPORT_LINES, NOW } from "../site/app/sample-data.js";

const appJs = readFileSync(new URL("../site/app/app.js", import.meta.url), "utf8");
const appHtml = readFileSync(new URL("../site/app/index.html", import.meta.url), "utf8");
const H = 3600e3;

test("flight progress is worked out from departure and arrival times", () => {
  const dep = NOW - 5 * H, arr = NOW + 5 * H;
  assert.deepEqual(flightProgress({ departed: dep, arrives: arr, now: NOW }), { share: 0.5, minutesLeft: 300 });
  assert.equal(flightProgress({ departed: NOW + H, arrives: NOW + 9 * H, now: NOW }).share, 0);
  assert.deepEqual(flightProgress({ departed: NOW - 9 * H, arrives: NOW - H, now: NOW }), { share: 1, minutesLeft: 0 });
});

test("security wait: shown when fresh, never shown when stale or missing", () => {
  assert.equal(securityWait({ minutes: 18, updatedMin: 9 }).text, "About 18 min");
  assert.equal(securityWait({ minutes: 3, updatedMin: 2 }).text, "Under 5 min");
  assert.equal(securityWait({ minutes: 25, updatedMin: 75 }).text, "No recent wait time");
  assert.equal(securityWait(undefined).text, "No wait-time data for this airport");
});

test("the upgrade is always the next cabin up; first class has none", () => {
  assert.equal(nextCabin("economy"), "premium_economy");
  assert.equal(nextCabin("premium_economy"), "business");
  assert.equal(nextCabin("business"), "first");
  assert.equal(nextCabin("first"), null);
});

test("upgrade checks run before boarding: daily from 7 days, often once check-in opens, stop 2 hours out", () => {
  const dep = (h) => NOW + h * H;
  assert.equal(upgradePhase({ departs: dep(24 * 8), now: NOW }), "not-yet");
  assert.equal(upgradePhase({ departs: dep(24 * 3), now: NOW }), "daily");
  assert.equal(upgradePhase({ departs: dep(13), now: NOW }), "check-in");
  assert.equal(upgradePhase({ departs: dep(1.5), now: NOW }), "closed");
});

test("the upgrade gap is the cabin-above price minus what they paid", () => {
  assert.equal(upgradeGap({ paid: 1650, upperPrice: 2830 }), 1180);
  assert.throws(() => upgradeGap({ paid: 0, upperPrice: 2830 }));
});

test("sample trips: marked sample, one in the air, one departing with check-in open", () => {
  assert.ok(TRIPS.length >= 2);
  for (const t of TRIPS) assert.equal(t.source, "sample", t.id);
  assert.ok(TRIPS.some((t) => { const p = flightProgress({ departed: t.departs, arrives: t.arrives, now: NOW }).share; return p > 0 && p < 1; }));
  assert.ok(TRIPS.some((t) => upgradePhase({ departs: t.departs, now: NOW }) === "check-in"));
  for (const t of TRIPS) if (t.upgrade) assert.equal(t.upgrade.cabin, nextCabin(t.cabin), t.id);
  for (const t of TRIPS) if (t.upgrade?.seatsLeft != null) assert.equal(t.upgrade.seatsSource, "seat map", t.id);
  for (const code of Object.keys(AIRPORT_LINES)) assert.equal(AIRPORT_LINES[code].source, "sample", code);
});

test("the app has a Trips screen, linked from the header, and says what is sample", () => {
  assert.match(appHtml, /href="#\/trips"/);
  assert.match(appJs, /screen === "trips"\) tripsScreen\(\)/);
  assert.match(appJs, /screen === "trip"\) tripScreen\(id\)/);
  assert.match(appJs, /No wait-time source chosen yet/);
  assert.match(appJs, /airline's own upgrade offer/);
});

test("no upgrade watch once the flight has left, and no claim that the airline's offer is cheaper", () => {
  assert.match(appJs, /NOW >= t\.departs\) return ""/);
  assert.doesNotMatch(appJs, /often cheaper/);
});
