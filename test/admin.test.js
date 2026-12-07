import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { freshDb } from "./helpers.js";
import { onRequestGet } from "../functions/admin.js";

const SECRET = "test-secret-only-for-tests-1234567890";
let proxy, db;
before(async () => { proxy = await freshDb(); db = proxy.env.DB; });
after(async () => { await proxy.dispose(); });
beforeEach(async () => {
  await db.exec("DELETE FROM waitlist");
  await db.prepare("INSERT INTO waitlist (email, airport, created_at) VALUES (?, ?, ?)")
    .bind("pat@example.com", "<b>DEN</b>", "2026-12-07T12:00:00.000Z").run();
  await db.prepare("INSERT INTO waitlist (email, airport, created_at, plan) VALUES (?, ?, ?, ?)")
    .bind("sam@example.com", "LHR", "2026-12-07T13:00:00.000Z", "plus").run();
});

const basic = (pw) => "Basic " + btoa("owner:" + pw);
const open = (auth, env = { DB: db, ADMIN_SECRET: SECRET }) =>
  onRequestGet({ request: new Request("http://localhost/admin", { headers: auth ? { authorization: auth } : {} }), env });

test("without the secret, the list is refused and the browser is asked for it", async () => {
  const res = await open(null);
  assert.equal(res.status, 401);
  assert.match(res.headers.get("www-authenticate"), /^Basic/);
  assert.doesNotMatch(await res.text(), /pat@example\.com/);
});

test("a wrong secret is refused", async () => {
  const res = await open(basic("wrong"));
  assert.equal(res.status, 401);
  assert.doesNotMatch(await res.text(), /pat@example\.com/);
});

test("if no secret has been set up, nobody gets in, even with a blank password", async () => {
  for (const auth of [null, basic(""), basic("undefined")]) {
    const res = await open(auth, { DB: db });
    assert.equal(res.status, 401);
  }
});

test("with the right secret, the list shows each email, airport and join time", async () => {
  const res = await open(basic(SECRET));
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /pat@example\.com/);
  assert.match(html, /2026-12-07/);
  assert.match(html, /2 people/);
});

test("the list shows which plan each person would pick, and a count per plan", async () => {
  const html = await (await open(basic(SECRET))).text();
  assert.match(html, /Plus: 1/);
  assert.match(html, /No answer: 1/);
  assert.match(html, /sam@example\.com[\s\S]*Plus/);
});

test("the list page is never cached or indexed by search engines", async () => {
  const res = await open(basic(SECRET));
  assert.match(res.headers.get("cache-control"), /no-store/);
  assert.match(res.headers.get("x-robots-tag"), /noindex/);
});

test("anything people typed is shown as text, never run as code", async () => {
  const html = await (await open(basic(SECRET))).text();
  assert.doesNotMatch(html, /<b>DEN<\/b>/);
  assert.match(html, /&lt;b&gt;DEN&lt;\/b&gt;/);
});
