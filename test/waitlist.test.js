import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { freshDb, postJson, rows } from "./helpers.js";
import { onRequestPost } from "../functions/api/waitlist.js";

let proxy, env;
before(async () => { proxy = await freshDb(); env = proxy.env; });
after(async () => { await proxy.dispose(); });
beforeEach(async () => { await env.DB.exec("DELETE FROM waitlist"); });

const send = (body) => onRequestPost({ request: postJson(body), env });

test("a good email and airport are saved, and the reply says you're on the list", async () => {
  const res = await send({ email: "  Pat@Example.com ", airport: " den " });
  assert.equal(res.status, 201);
  assert.match((await res.json()).message, /You're on the list/);
  const saved = await rows(env.DB);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].email, "pat@example.com");
  assert.equal(saved[0].airport, "DEN");
  assert.ok(!Number.isNaN(Date.parse(saved[0].created_at)), "join time is stored");
});

test("only email, airport and time are stored; extra fields are ignored", async () => {
  await send({ email: "a@b.co", airport: "LHR", name: "Pat", phone: "555" });
  const saved = await rows(env.DB);
  assert.deepEqual(Object.keys(saved[0]).sort(), ["airport", "created_at", "email", "id", "plan"]);
});

test("the plan they'd pick is saved, in any capitals", async () => {
  assert.equal((await send({ email: "p@b.co", plan: "Plus" })).status, 201);
  assert.equal((await rows(env.DB))[0].plan, "plus");
});

test("the plan question is optional; 'not sure' and blank are both fine", async () => {
  assert.equal((await send({ email: "a@b.co" })).status, 201);
  assert.equal((await send({ email: "c@d.co", plan: "unsure" })).status, 201);
  assert.deepEqual((await rows(env.DB)).map((r) => r.plan), ["", "unsure"]);
});

test("an unknown plan is rejected and nothing is saved", async () => {
  const res = await send({ email: "a@b.co", plan: "platinum" });
  assert.equal(res.status, 400);
  assert.equal((await rows(env.DB)).length, 0);
});

test("home airport is optional", async () => {
  const res = await send({ email: "a@b.co" });
  assert.equal(res.status, 201);
  assert.equal((await rows(env.DB))[0].airport, "");
});

for (const bad of ["", "   ", "not-an-email", "a@b", "a b@c.com", "@b.com", "a@.com", "a@b.com<script>", "x".repeat(250) + "@b.com", 42, null]) {
  test(`a bad email is rejected and nothing is saved: ${JSON.stringify(bad).slice(0, 30)}`, async () => {
    const res = await send({ email: bad, airport: "DEN" });
    assert.equal(res.status, 400);
    assert.match((await res.json()).message, /valid email/i);
    assert.equal((await rows(env.DB)).length, 0);
  });
}

test("a too-long airport is rejected", async () => {
  const res = await send({ email: "a@b.co", airport: "x".repeat(41) });
  assert.equal(res.status, 400);
  assert.equal((await rows(env.DB)).length, 0);
});

test("a duplicate email is rejected, even with different capitals or spaces", async () => {
  assert.equal((await send({ email: "pat@example.com" })).status, 201);
  const res = await send({ email: " PAT@example.COM ", airport: "SFO" });
  assert.equal(res.status, 409);
  assert.match((await res.json()).message, /already on the list/i);
  const saved = await rows(env.DB);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].airport, "", "the first entry is not overwritten");
});

test("a broken request body is rejected, not crashed on", async () => {
  const req = new Request("http://localhost/api/waitlist", { method: "POST", headers: { "content-type": "application/json" }, body: "{oops" });
  const res = await onRequestPost({ request: req, env });
  assert.equal(res.status, 400);
});

test("a plain form post (no JavaScript) also works", async () => {
  const req = new Request("http://localhost/api/waitlist", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "email=form%40example.com&airport=jfk",
  });
  const res = await onRequestPost({ request: req, env });
  assert.equal(res.status, 201);
  assert.equal((await rows(env.DB))[0].email, "form@example.com");
});

test("joining sends no email or any other outside request", async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("no outside calls allowed"); };
  try {
    assert.equal((await send({ email: "quiet@example.com" })).status, 201);
  } finally { globalThis.fetch = realFetch; }
  assert.equal(calls, 0);
});
