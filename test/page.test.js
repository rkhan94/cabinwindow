import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
export const PRIVACY = "We store only your email, your home airport, the plan you'd pick and the time you joined, use them only to tell you when CabinWindow opens, and never share or sell them.";

test("the privacy placeholder is gone", () => {
  assert.doesNotMatch(page, /PRIVACY LINE/);
});

test("the privacy line names exactly what is stored", () => {
  assert.ok(page.includes(PRIVACY), "privacy sentence is on the page");
});

test("the form asks which plan they'd pick, optionally, with the proposed prices", () => {
  for (const v of ["free", "plus", "pro", "unsure"]) assert.match(page, new RegExp(`name="plan" value="${v}"`));
  assert.doesNotMatch(page, /name="plan"[^>]*required/);
});

test("the form shows the server's own message, so duplicates and bad emails are explained", () => {
  assert.match(page, /\.message/);
  assert.doesNotMatch(page, /isn't open yet/);
});

test("no two parts of the page share an id (a clash breaks the form)", () => {
  const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});

import { RULES } from "../src/lib/drop.js";

test("the hero chart is drawn from the app's sample data, not typed-in numbers", () => {
  assert.match(page, /import \{ WATCHES(, NOW)? \} from "\/app\/sample-data\.js"/);
  assert.match(page, /Sample data/);
});

test("the page explains the method with the same numbers the rules use", () => {
  assert.ok(page.includes(`${Math.round(RULES.minDropShare * 100)}% below`), "drop share");
  assert.ok(page.includes(`${RULES.lookbackDays} days`), "lookback");
  assert.ok(page.includes(`${RULES.minObservations} checks over ${RULES.minDays} days`), "minimum history");
  assert.match(page, /an estimate, not a guarantee/i);
  assert.match(page, /not enough history yet/i);
});

test("no decorative plane or cloud animation", () => {
  assert.doesNotMatch(page, /@keyframes (fly|drift)/);
});
