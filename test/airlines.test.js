import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AIRLINES, ALLIANCES, allianceMembers, matchesAirlines, describeAirlines } from "../site/app/airlines.js";

const appJs = readFileSync(new URL("../site/app/app.js", import.meta.url), "utf8");

test("the airline list has the big business-class airlines, each code once", () => {
  const codes = AIRLINES.map((a) => a.code);
  assert.equal(new Set(codes).size, codes.length, "no duplicate codes");
  for (const c of ["UA", "AA", "DL", "BA", "LH", "AF", "EK", "QR", "SQ", "PK"]) assert.ok(codes.includes(c), c);
  for (const a of AIRLINES) assert.ok(a.alliance === null || ALLIANCES.includes(a.alliance), a.code);
});

test("alliance shortcuts pick the right airlines", () => {
  const star = allianceMembers("Star Alliance");
  assert.ok(star.includes("UA") && star.includes("LH"));
  assert.ok(!star.includes("DL"));
  assert.ok(allianceMembers("oneworld").includes("BA"));
  assert.ok(allianceMembers("SkyTeam").includes("DL"));
});

test("'any airline' matches every fare", () => {
  assert.equal(matchesAirlines({ mode: "any", codes: [] }, ["XX", "YY"]), true);
  assert.equal(matchesAirlines(undefined, ["XX"]), true);
});

test("'only these' needs every flight on the trip to be on a chosen airline", () => {
  const pref = { mode: "only", codes: ["UA", "LH"] };
  assert.equal(matchesAirlines(pref, ["UA", "LH"]), true);
  assert.equal(matchesAirlines(pref, ["UA", "DL"]), false);
});

test("'avoid these' rejects a trip if any flight is on an avoided airline", () => {
  const pref = { mode: "avoid", codes: ["DL"] };
  assert.equal(matchesAirlines(pref, ["UA", "LH"]), true);
  assert.equal(matchesAirlines(pref, ["UA", "DL"]), false);
});

test("'only' or 'avoid' with no airlines chosen behaves like any airline", () => {
  assert.equal(matchesAirlines({ mode: "only", codes: [] }, ["XX"]), true);
});

test("the choice reads in plain words", () => {
  assert.equal(describeAirlines({ mode: "any", codes: [] }), "Any airline");
  assert.equal(describeAirlines({ mode: "only", codes: allianceMembers("oneworld") }), "oneworld airlines only");
  assert.equal(describeAirlines({ mode: "only", codes: ["UA"] }), "United Airlines only");
  assert.equal(describeAirlines({ mode: "avoid", codes: ["UA", "LH"] }), "Avoiding United Airlines and Lufthansa");
  assert.equal(describeAirlines({ mode: "only", codes: ["UA", "LH", "AC"] }), "Only United Airlines, Lufthansa and 1 more");
});

test("airline search puts the best match first", async () => {
  const { searchAirlines } = await import("../site/app/airlines.js");
  assert.equal(searchAirlines("pia")[0].code, "PK");
  assert.equal(searchAirlines("ek")[0].code, "EK");
  assert.equal(searchAirlines("luft")[0].code, "LH");
});

test("the add-a-watch screen asks about airlines", () => {
  assert.match(appJs, /name="airmode"/);
});
