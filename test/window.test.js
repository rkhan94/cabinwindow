import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateWindow } from "../src/lib/window.js";

const NOT_A_GUARANTEE = "an estimate, not a guarantee";

test("fewer than 5 past drops: no window, says not enough history yet", () => {
  for (const d of [[], [5], [5, 6, 7, 8]]) {
    const w = estimateWindow(d);
    assert.equal(w.status, "not-enough-history");
    assert.equal(w.hours, null);
    assert.equal(w.text, "Not enough history yet");
  }
});

test("5 to 14 past drops: low confidence", () => {
  assert.equal(estimateWindow([1, 2, 9, 10, 11]).confidence, "low");
});

test("15 to 29 past drops: medium confidence", () => {
  assert.equal(estimateWindow(Array(15).fill(9)).confidence, "medium");
});

test("30 or more past drops: high confidence", () => {
  assert.equal(estimateWindow(Array(30).fill(9)).confidence, "high");
});

test("the window is the median length of past drops", () => {
  assert.equal(estimateWindow([1, 2, 9, 30, 200]).hours, 9);
  assert.equal(estimateWindow([2, 4, 8, 10, 12, 100]).hours, 9);
});

test("every window shown says it is an estimate, not a guarantee, with its confidence", () => {
  const w = estimateWindow(Array(15).fill(9));
  assert.equal(w.text, `About 9 hours. Confidence: medium. ${NOT_A_GUARANTEE[0].toUpperCase()}${NOT_A_GUARANTEE.slice(1)}.`);
});

test("short and long windows read naturally", () => {
  assert.match(estimateWindow(Array(5).fill(0.5)).text, /^Under an hour\./);
  assert.match(estimateWindow(Array(5).fill(1)).text, /^About 1 hour\./);
  assert.match(estimateWindow(Array(5).fill(72)).text, /^About 3 days\./);
});

test("bad durations are ignored, not counted as history", () => {
  assert.equal(estimateWindow([5, 6, 7, 8, -1, NaN, "9"]).status, "not-enough-history");
});
