import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const shipped = ["site/index.html", "site/app/index.html", "site/app/app.js", "functions/admin.js"];

test("the name is written CabinWindow, one word, everywhere people see it", () => {
  for (const f of shipped) assert.doesNotMatch(read(f), /Cabin Window/, f);
  assert.match(read("site/index.html"), /CabinWindow/);
});

test("the logo files exist and are self-contained (no outside fonts or images)", () => {
  for (const f of ["site/logo.svg", "site/mark.svg"]) {
    const svg = read(f);
    assert.match(svg, /^<svg[^>]+xmlns="http:\/\/www.w3.org\/2000\/svg"/, f);
    assert.match(svg, /<title[^>]*>CabinWindow<\/title>/, f);
    assert.doesNotMatch(svg, /<text|href=|url\(/, `${f} must not depend on fonts or links`);
  }
  assert.ok(readdirSync(new URL("../site", import.meta.url)).includes("logo.svg"));
});

test("both pages show the logo mark and use it as the browser-tab icon", () => {
  for (const f of ["site/index.html", "site/app/index.html"]) {
    const html = read(f);
    assert.match(html, /<link rel="icon" href="\/mark.svg" type="image\/svg\+xml">/, f);
    assert.match(html, /class="brand"[^>]*>\s*<svg/, f);
  }
});
