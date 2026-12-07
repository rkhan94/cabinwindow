import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
export const PRIVACY = "We store only your email, your home airport and the time you joined, use them only to tell you when Cabin Window opens, and never share or sell them.";

test("the privacy placeholder is gone", () => {
  assert.doesNotMatch(page, /PRIVACY LINE/);
});

test("the privacy line names exactly what is stored", () => {
  assert.ok(page.includes(PRIVACY), "privacy sentence is on the page");
});

test("the form shows the server's own message, so duplicates and bad emails are explained", () => {
  assert.match(page, /\.message/);
  assert.doesNotMatch(page, /isn't open yet/);
});
