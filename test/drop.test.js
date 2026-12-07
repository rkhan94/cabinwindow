import { test } from "node:test";
import assert from "node:assert/strict";
import { assessPrice, shouldRealert, dropEnded } from "../src/lib/drop.js";

const NOW = Date.parse("2026-12-07T12:00:00Z");
const HOUR = 3600e3, DAY = 24 * HOUR;
// n observations spread evenly over `days` days before NOW, all at `price`.
const history = (n, days, price) =>
  Array.from({ length: n }, (_, i) => ({ price, seenAt: new Date(NOW - (i * days * DAY) / n - HOUR).toISOString() }));

test("a price 15%+ and $150+ below the 14-day usual price is a drop", () => {
  const r = assessPrice({ price: 4000, history: history(28, 14, 5000), now: NOW });
  assert.equal(r.status, "drop");
  assert.equal(r.usual, 5000);
});

test("usual price is the median, so one odd price doesn't move it", () => {
  const h = history(28, 14, 5000); h[0].price = 99999;
  assert.equal(assessPrice({ price: 4000, history: h, now: NOW }).usual, 5000);
});

test("a fall of less than 15% is not a drop", () => {
  assert.equal(assessPrice({ price: 4300, history: history(28, 14, 5000), now: NOW }).status, "normal");
});

test("a fall of 15%+ but under $150 is not a drop", () => {
  assert.equal(assessPrice({ price: 800, history: history(28, 14, 900), now: NOW }).status, "normal");
});

test("fewer than 20 observations means not enough history", () => {
  assert.equal(assessPrice({ price: 1000, history: history(19, 14, 5000), now: NOW }).status, "not-enough-history");
});

test("20+ observations but on fewer than 7 days means not enough history", () => {
  assert.equal(assessPrice({ price: 1000, history: history(40, 5, 5000), now: NOW }).status, "not-enough-history");
});

test("prices older than 14 days are ignored", () => {
  const old = history(28, 14, 5000).map((o) => ({ ...o, seenAt: new Date(Date.parse(o.seenAt) - 30 * DAY).toISOString() }));
  assert.equal(assessPrice({ price: 1000, history: old, now: NOW }).status, "not-enough-history");
});

test("a subscriber's own target price alerts even without enough history", () => {
  const r = assessPrice({ price: 2500, history: [], now: NOW, target: 2600 });
  assert.equal(r.status, "target");
  assert.equal(r.usual, null);
});

test("a real drop is reported as a drop even when a target is also met", () => {
  assert.equal(assessPrice({ price: 4000, history: history(28, 14, 5000), now: NOW, target: 4500 }).status, "drop");
});

test("bad prices are refused, never guessed at", () => {
  for (const price of [0, -5, NaN, "4000", null]) {
    assert.throws(() => assessPrice({ price, history: history(28, 14, 5000), now: NOW }));
  }
});

test("a second alert for the same drop only if the price falls another 5%", () => {
  assert.equal(shouldRealert({ lastAlertedPrice: 4000, price: 3850 }), false);
  assert.equal(shouldRealert({ lastAlertedPrice: 4000, price: 3800 }), true);
});

test("a drop ends when the price returns above 95% of usual", () => {
  assert.equal(dropEnded({ price: 4750, usual: 5000 }), false);
  assert.equal(dropEnded({ price: 4760, usual: 5000 }), true);
});
