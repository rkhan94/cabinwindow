import { test } from "node:test";
import assert from "node:assert/strict";
import { AIRPORTS, findAirport } from "../site/app/airports.js";

test("the list covers airports worldwide with scheduled flights, not a hand-picked few", () => {
  assert.ok(AIRPORTS.length > 2000, `only ${AIRPORTS.length}`);
});

test("Islamabad (ISB) and other airports people asked about are there", () => {
  for (const code of ["ISB", "LHE", "KHI", "DEN", "LHR", "NRT", "DXB", "JNB", "EZE"]) {
    assert.ok(findAirport(code), code);
  }
});

test("you can type a code, a city or an airport name, in any capitals", () => {
  assert.equal(findAirport("isb").code, "ISB");
  assert.equal(findAirport("Islamabad").code, "ISB");
  assert.equal(findAirport(" denver ").code, "DEN");
  assert.equal(findAirport("Denver International Airport").code, "DEN");
});

test("a city with several airports picks its main one", () => {
  assert.equal(findAirport("London").code, "LHR");
  assert.equal(findAirport("Tokyo").code, "HND");
});

test("nonsense finds nothing rather than a wrong airport", () => {
  assert.equal(findAirport("zzzz"), null);
  assert.equal(findAirport(""), null);
});
