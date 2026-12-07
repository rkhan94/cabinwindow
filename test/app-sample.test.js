// The app prototype runs on sample data. These checks keep it honest:
// every number it shows must come from the real rules, and it must say "Sample data".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WATCHES, NOW } from "../site/app/sample-data.js";
import { assessPrice } from "../src/lib/drop.js";
import { estimateWindow } from "../src/lib/window.js";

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

test("each buying window is what the real estimate says, never invented", () => {
  for (const w of WATCHES) {
    assert.deepEqual(w.window, estimateWindow(w.pastDropHours), w.id);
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
