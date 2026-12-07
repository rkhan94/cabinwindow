// Drop Clock: how long will this lower price last? Survival analysis over past drops on the
// route, weighted toward drops that looked like this one. Proposal: not shown to subscribers
// until the owner approves it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dropClock, survival, chanceWords } from "../src/lib/dropclock.js";

const ended = (hours, o = {}) => ({ hours, ended: true, depth: 0.2, seatsLeft: 5, daysOut: 60, ...o });
const running = (hours, o = {}) => ({ ...ended(hours, o), ended: false });

test("fewer than 5 finished drops: not enough history yet, never a guess", () => {
  const r = dropClock({ past: [ended(3), ended(5), ended(7), ended(9), running(40)], now: { depth: 0.2, seatsLeft: 5, daysOut: 60 } });
  assert.equal(r.status, "not-enough-history");
  assert.equal(r.text, "Not enough history yet");
});

test("drops still running count too, so the window isn't cut short", () => {
  // Plain median of the finished ones is 6 h. Counting the 3 still-running drops (20 h+) gives 8 h.
  const past = [2, 4, 6, 8, 10].map((h) => ended(h)).concat([20, 20, 20].map((h) => running(h)));
  const r = dropClock({ past, now: { depth: 0.2, seatsLeft: 5, daysOut: 60 } });
  assert.equal(r.hours, 8);
});

test("chances fall over time and stay between 0 and 1", () => {
  const past = [3, 5, 6, 8, 9, 12, 14, 18, 24, 30].map((h) => ended(h));
  const { chances } = dropClock({ past, now: { depth: 0.2, seatsLeft: 5, daysOut: 60 } });
  const v = [chances[2], chances[6], chances[12], chances[24]];
  for (const c of v) assert.ok(c >= 0 && c <= 1);
  for (let i = 1; i < v.length; i++) assert.ok(v[i] <= v[i - 1]);
});

test("a drop like the short-lived ones gets a shorter window than one like the long-lived ones", () => {
  const quick = [2, 3, 3, 4, 5, 5, 6].map((h) => ended(h, { depth: 0.4, seatsLeft: 2, daysOut: 10 }));
  const slow = [20, 24, 28, 30, 36, 40, 48].map((h) => ended(h, { depth: 0.16, seatsLeft: 9, daysOut: 120 }));
  const past = [...quick, ...slow];
  const deep = dropClock({ past, now: { depth: 0.38, seatsLeft: 2, daysOut: 12 } });
  const mild = dropClock({ past, now: { depth: 0.17, seatsLeft: 9, daysOut: 110 } });
  assert.ok(deep.hours < 8, `deep ${deep.hours}`);
  assert.ok(mild.hours > 18, `mild ${mild.hours}`);
});

test("confidence comes from how many similar drops we've seen, not from the total", () => {
  const many = Array.from({ length: 40 }, (_, i) => ended(5 + (i % 10)));
  assert.equal(dropClock({ past: many, now: { depth: 0.2, seatsLeft: 5, daysOut: 60 } }).confidence, "high");
  const unlike = Array.from({ length: 40 }, (_, i) => ended(5 + (i % 10), { depth: 0.6, seatsLeft: 1, daysOut: 2 }));
  const r = dropClock({ past: [...unlike, ...[4, 6, 8, 10, 12].map((h) => ended(h))], now: { depth: 0.2, seatsLeft: 5, daysOut: 60 } });
  assert.notEqual(r.confidence, "high");
});

test("the words always say it's an estimate, with the chances in plain language", () => {
  const past = [3, 5, 6, 8, 9, 12, 14, 18, 24, 30].map((h) => ended(h));
  const r = dropClock({ past, now: { depth: 0.2, seatsLeft: 5, daysOut: 60 } });
  assert.match(r.text, /An estimate, not a guarantee\./);
  assert.match(r.chanceText, /^Still there in 2 hours: (\d in 10|less than 1 in 10|more than 9 in 10)\. In 12 hours: (\d in 10|less than 1 in 10|more than 9 in 10)\.$/);
});

test("survival curve: the textbook example", () => {
  // Times 1,2,3 ended; 2 still running at 2. S(1)=4/5, S(2)=4/5*3/4=0.6, S(3)=0.6*(1-1/1)=0
  const s = survival([{ hours: 1, ended: true, w: 1 }, { hours: 2, ended: true, w: 1 }, { hours: 2, ended: false, w: 1 }, { hours: 2, ended: false, w: 1 }, { hours: 3, ended: true, w: 1 }]);
  assert.equal(s(0.5), 1);
  assert.equal(s(1), 0.8);
  assert.ok(Math.abs(s(2) - 0.6) < 1e-9);
  assert.equal(s(3), 0);
});

test("chances are never shown as 0 in 10 or 10 in 10", () => {
  assert.equal(chanceWords(0), "less than 1 in 10");
  assert.equal(chanceWords(0.04), "less than 1 in 10");
  assert.equal(chanceWords(0.05), "1 in 10");
  assert.equal(chanceWords(0.5), "5 in 10");
  assert.equal(chanceWords(0.94), "9 in 10");
  assert.equal(chanceWords(0.95), "more than 9 in 10");
  assert.equal(chanceWords(1), "more than 9 in 10");
});

test("no window's words ever say 0 in 10 or 10 in 10, and every window has a confidence level", () => {
  const e = (hours, o) => ({ hours, ended: true, ...o });
  const past = [...[2, 3, 3, 4, 5, 5, 6].map((h) => e(h, { depth: 0.4, seatsLeft: 2, daysOut: 10 })),
    ...[20, 24, 28, 30, 36, 40, 48].map((h) => e(h, { depth: 0.16, seatsLeft: 9, daysOut: 120 }))];
  for (const now of [{ depth: 0.38, seatsLeft: 2, daysOut: 12 }, { depth: 0.17, seatsLeft: 9, daysOut: 110 }]) {
    const r = dropClock({ past, now });
    assert.doesNotMatch(r.chanceText, /\b(0|10) in 10/);
    assert.match(r.text, /Confidence: (low|medium|high)\. An estimate, not a guarantee\./);
  }
});
