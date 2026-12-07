import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PLANS, PLAN_STATUS, COSTS, yearlySaving, expectedMonthlyCost } from "../site/app/plans.js";

const landing = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
const appJs = readFileSync(new URL("../site/app/app.js", import.meta.url), "utf8");

test("plans are marked as proposed, not on sale", () => {
  assert.match(PLAN_STATUS, /not on sale yet/i);
  assert.match(landing, /not on sale yet/i);
});

test("there is a free plan, and paid plans cost less than the big competitors ($129.99+ a year)", () => {
  assert.equal(PLANS[0].monthly, 0);
  for (const p of PLANS.slice(1)) assert.ok(p.yearly < 129.99, p.id);
});

test("yearly is always cheaper than 12 months, and the saving is worked out, not typed", () => {
  for (const p of PLANS.slice(1)) {
    assert.ok(p.yearly < p.monthly * 12, p.id);
    assert.equal(yearlySaving(p), Math.round(p.monthly * 12 - p.yearly));
  }
});

test("every plan caps its watches, so Duffel costs stay bounded", () => {
  for (const p of PLANS) assert.ok(Number.isInteger(p.watches) && p.watches > 0, p.id);
});

test("each paid plan's monthly price covers its expected Duffel searches plus card fees", () => {
  for (const p of PLANS.slice(1)) {
    const cost = expectedMonthlyCost(p);
    assert.ok(p.monthly > cost, `${p.id}: $${p.monthly} vs cost $${cost.toFixed(2)}`);
  }
});

test("the Duffel cost used is its published $0.005 a search", () => {
  assert.equal(COSTS.perSearch, 0.005);
});

test("the website shows the same prices as the app", () => {
  for (const p of PLANS.slice(1)) {
    assert.ok(landing.includes(`$${p.monthly}`), `${p.id} monthly`);
    assert.ok(landing.includes(`$${p.yearly}`), `${p.id} yearly`);
  }
});

test("the app has plans and settings screens, linked from the header", () => {
  const appHtml = readFileSync(new URL("../site/app/index.html", import.meta.url), "utf8");
  assert.match(appHtml, /href="#\/plans"/);
  assert.match(appHtml, /href="#\/settings"/);
  assert.match(appJs, /screen === "plans"\) plansScreen\(\)/);
  assert.match(appJs, /screen === "settings"\) settingsScreen\(\)/);
});

import { freeDelayHours, SUMMARY_HOUR, SUMMARY_TZ } from "../site/app/plans.js";

test("free users' daily summary goes out at 8 am Denver time", () => {
  assert.equal(SUMMARY_HOUR, 8);
  assert.equal(SUMMARY_TZ, "America/Denver");
});

test("the free-plan delay is worked out from when the drop was spotted", () => {
  // 5 am in Denver (12:00 UTC in December): next summary at 8 am, 3 hours later.
  assert.equal(freeDelayHours(Date.parse("2026-12-07T12:00:00Z")), 3);
  // 9 am in Denver: the summary has just gone, so the next is 23 hours later.
  assert.equal(freeDelayHours(Date.parse("2026-12-07T16:00:00Z")), 23);
  // 7:30 pm in Denver (02:30 UTC next day): 12.5 hours.
  assert.equal(freeDelayHours(Date.parse("2026-12-08T02:30:00Z")), 12.5);
});

test("upgrade prompts link to the plans screen and say when a price may be gone", () => {
  assert.match(appJs, /function upgradeCard/);
  assert.match(appJs, /may be gone by then/);
  assert.match(appJs, /href="#\/plans"/);
});

test("you can preview the app as Free, Plus or Pro", () => {
  for (const id of ["free", "plus", "pro"]) assert.match(appJs, new RegExp(`value="\\$\\{p\\.id\\}"|value="${id}"`));
  assert.match(appJs, /name="previewPlan"/);
});
