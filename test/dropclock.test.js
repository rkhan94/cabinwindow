// Drop Clock: how long will this lower price last? Survival analysis over past drops on the
// route, weighted toward drops that looked like this one. Approved by the owner on 7 Dec 2026
// as the window to buy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dropClock, survival, chanceWords, windowRecord, SURE } from "../src/lib/dropclock.js";
import { estimateWindow } from "../src/lib/window.js";

const ended = (hours, o = {}) => ({ hours, ended: true, depth: 0.2, seatsLeft: 5, daysOut: 60, ...o });
const running = (hours, o = {}) => ({ ...ended(hours, o), ended: false });

test("fewer than 5 finished drops: not enough history yet, never a guess", () => {
  const r = dropClock({ past: [ended(3), ended(5), ended(7), ended(9), running(40)], now: { depth: 0.2, seatsLeft: 5, daysOut: 60 } });
  assert.equal(r.status, "not-enough-history");
  assert.equal(r.text, "Not enough history yet");
});

test("the window is a high-probability one: at least 8 in 10 similar drops lasted that long", () => {
  // 10 drops ending at 5..14 h. Still there after 5 h: 9 in 10; after 6 h: 8 in 10; after 7 h: 7 in 10.
  const past = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((h) => ended(h));
  const r = dropClock({ past, now: { depth: 0.2, seatsLeft: 5, daysOut: 60 } });
  assert.equal(SURE, 0.8);
  assert.equal(r.hours, 6);
  assert.equal(r.text, "About 6 hours. Confidence: low. An estimate, not a guarantee.");
});

test("drops still running count too, so the window isn't cut short", () => {
  // Same 10 finished drops plus 10 still running at 30 h: 8 in 10 are still there after 8 h, not 6.
  const past = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((h) => ended(h)).concat(Array.from({ length: 10 }, () => running(30)));
  const r = dropClock({ past, now: { depth: 0.2, seatsLeft: 5, daysOut: 60 } });
  assert.equal(r.hours, 8);
});

test("if even the first drops to end push the chance under 8 in 10, the window says 'Under'", () => {
  const past = [3, 3, 9, 12, 15].map((h) => ended(h));
  const r = dropClock({ past, now: { depth: 0.2, seatsLeft: 5, daysOut: 60 } });
  assert.equal(r.under, true);
  assert.match(r.text, /^Under 3 hours\. /);
});

test("if 8 in 10 were still there at the longest drop we saw, the window says 'More than'", () => {
  const past = [10, 20, 30, 40, 50].map((h) => ended(h)).concat(Array.from({ length: 20 }, () => running(60)));
  const r = dropClock({ past, now: { depth: 0.2, seatsLeft: 5, daysOut: 60 } });
  assert.equal(r.atLeast, true);
  assert.match(r.text, /^More than 3 days\. /);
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

test("each drop keeps both answers side by side, ready to check against how long it really lasted", () => {
  const past = [3, 5, 6, 8, 9, 12, 14, 18, 24, 30].map((h) => ended(h)).concat([running(40)]);
  const now = { depth: 0.2, seatsLeft: 5, daysOut: 60 };
  const r = windowRecord({ past, now });
  const dc = dropClock({ past, now });
  const simple = estimateWindow([3, 5, 6, 8, 9, 12, 14, 18, 24, 30]);
  assert.deepEqual(r, {
    dropClock: { hours: dc.hours, atLeast: dc.atLeast, under: dc.under, confidence: dc.confidence, chances: dc.chances },
    simple: { hours: simple.hours, confidence: simple.confidence },
    actualHours: null,
  });
});

test("with too little history, both answers say so", () => {
  const r = windowRecord({ past: [ended(3)], now: {} });
  assert.deepEqual(r.dropClock, { hours: null, atLeast: null, under: null, confidence: null, chances: null });
  assert.deepEqual(r.simple, { hours: null, confidence: null });
});
