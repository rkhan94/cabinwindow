import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CABINS, cabinName } from "../site/app/cabins.js";
import { assessPrice, RULES } from "../src/lib/drop.js";
import { WATCHES } from "../site/app/sample-data.js";

const appJs = readFileSync(new URL("../site/app/app.js", import.meta.url), "utf8");
const landing = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");

const NOW = Date.parse("2026-12-07T12:00:00Z");
const DAY = 24 * 3600e3;
const history = (n, days, price) =>
  Array.from({ length: n }, (_, i) => ({ price, seenAt: new Date(NOW - (i * days * DAY) / n - 3600e3).toISOString() }));

test("every cabin is offered, using the fare provider's cabin names", () => {
  assert.deepEqual(CABINS.map((c) => c.id), ["economy", "premium_economy", "business", "first"]);
  assert.equal(cabinName("premium_economy"), "Premium economy");
  assert.equal(cabinName("first"), "First");
});

test("each cabin has its own minimum dollar drop, and business keeps the approved $150", () => {
  for (const c of CABINS) assert.ok(c.minDrop > 0, c.id);
  assert.equal(CABINS.find((c) => c.id === "business").minDrop, 150);
  assert.equal(RULES.minDropShare, 0.15, "the 15% rule is the same for every cabin");
});

test("a $70 fall on a $400 economy fare is a drop in economy, but would not be in business", () => {
  const h = history(28, 14, 400);
  assert.equal(assessPrice({ price: 330, history: h, now: NOW, cabin: "economy" }).status, "drop");
  assert.equal(assessPrice({ price: 330, history: h, now: NOW, cabin: "business" }).status, "normal");
});

test("with no cabin given, the business rule applies", () => {
  assert.equal(assessPrice({ price: 330, history: history(28, 14, 400), now: NOW }).status, "normal");
});

test("an unknown cabin is refused, never guessed", () => {
  assert.throws(() => assessPrice({ price: 330, history: history(28, 14, 400), now: NOW, cabin: "luxury" }));
});

test("every sample watch has a cabin, and the samples show more than business", () => {
  for (const w of WATCHES) assert.ok(CABINS.some((c) => c.id === w.cabin), w.id);
  assert.ok(WATCHES.some((w) => w.cabin !== "business"));
});

test("the add-a-watch screen asks which cabin", () => {
  assert.match(appJs, /name="cabin"/);
});

test("the app never hard-codes 'business' where it should say the watch's cabin", () => {
  assert.doesNotMatch(appJs, /business seats|business fares|· business ·|\} business \$\{/i);
});

test("the website says every cabin is covered", () => {
  for (const word of [/economy/i, /premium economy/i, /business/i, /first/i]) assert.match(landing, word);
});

test("all four cabin minimums are marked approved by the owner (7 Dec 2026), none still proposed", () => {
  const src = readFileSync(new URL("../site/app/cabins.js", import.meta.url), "utf8");
  const plan = readFileSync(new URL("../docs/app-plan.md", import.meta.url), "utf8");
  assert.match(src, /approved by the owner on 7 Dec 2026/);
  assert.doesNotMatch(src, /PROPOSED/);
  assert.doesNotMatch(plan, /Proposed, waiting for the owner's yes:\*\* economy/);
  assert.deepEqual(CABINS.map((c) => c.minDrop), [50, 100, 150, 250]);
});
