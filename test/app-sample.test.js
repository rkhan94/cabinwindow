// The app prototype runs on sample data. These checks keep it honest:
// every number it shows must come from the real rules, and it must say "Sample data".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WATCHES, NOW } from "../site/app/sample-data.js";
import { assessPrice } from "../src/lib/drop.js";
import { estimateWindow } from "../src/lib/window.js";
import { dropClock } from "../src/lib/dropclock.js";

const html = readFileSync(new URL("../site/app/index.html", import.meta.url), "utf8");
const js = readFileSync(new URL("../site/app/app.js", import.meta.url), "utf8");

test("the app says Sample data on screen", () => {
  assert.match(html, /Sample data/);
  assert.match(js, /Sample data/);
});

test("every sample watch is marked as sample", () => {
  assert.ok(WATCHES.length >= 3);
  for (const w of WATCHES) assert.equal(w.source, "sample", w.id);
});

test("each watch's drop status is what the real drop rule says", () => {
  for (const w of WATCHES) {
    const r = assessPrice({ price: w.price, history: w.history, now: NOW, target: w.target, cabin: w.cabin });
    assert.equal(w.status, r.status, w.id);
    assert.equal(w.usual, r.usual, w.id);
  }
});

test("each buying window is what Drop Clock says, never invented", () => {
  for (const w of WATCHES) {
    assert.deepEqual(w.window, dropClock({ past: w.pastDrops, now: w.nowDrop }), w.id);
  }
});

test("the simple window is kept beside it, worked out from the same finished drops", () => {
  for (const w of WATCHES) {
    const finished = w.pastDrops.filter((d) => d.ended).map((d) => d.hours);
    assert.deepEqual(w.pastDropHours, finished, w.id);
    assert.deepEqual(w.simpleWindow, estimateWindow(finished), w.id);
  }
});

test("today's drop depth matches the price and the usual price", () => {
  for (const w of WATCHES.filter((x) => x.status === "drop")) {
    assert.equal(w.nowDrop.depth, Math.round((1 - w.price / w.usual) * 100) / 100, w.id);
  }
});

test("every window shown has a confidence level and its chances in words", () => {
  for (const w of WATCHES.filter((x) => x.window.status === "estimate")) {
    assert.match(w.window.text, /Confidence: (low|medium|high)\. An estimate, not a guarantee\./, w.id);
    assert.match(w.window.chanceText, /^Still there in 2 hours: /, w.id);
  }
});

test("there is at least one 'not enough history yet' example, so that state is designed", () => {
  assert.ok(WATCHES.some((w) => w.window.status === "not-enough-history"));
});

test("seats left is only shown where the sample says the seat map supplied it", () => {
  for (const w of WATCHES) {
    if (w.seatsLeft !== null) assert.equal(w.seatsSource, "seat map", w.id);
  }
});

test("buttons that would leave the app are disabled on sample data", () => {
  assert.match(js, /No live fare on sample data/);
});

test("the app and the website show Drop Clock's chance line, built from similar past drops", () => {
  const site = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  for (const src of [js, site]) {
    assert.match(src, /window\.chanceText/);
    assert.match(src, /similar past drops/);
    assert.doesNotMatch(src, /Based on how long \$\{w\.window\.basedOn\} past drops/);
  }
});

test("the screens say the window is set where at least 8 in 10 similar drops were still there", () => {
  const site = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  for (const src of [js, site]) assert.match(src, /at least 8 in 10 similar past drops/);
  assert.doesNotMatch(site, /From how long past drops on the route lasted/);
});
