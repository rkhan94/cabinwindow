import { getPlatformProxy } from "wrangler";
import { readFileSync } from "node:fs";

// A fresh in-memory copy of the D1 database, with the real table definition.
export async function freshDb() {
  const proxy = await getPlatformProxy({ persist: false });
  const sql = readFileSync(new URL("../migrations/0001_waitlist.sql", import.meta.url), "utf8")
    .split("\n").filter((l) => !l.trim().startsWith("--")).join(" ");
  await proxy.env.DB.exec(sql.replace(/\s+/g, " ").trim());
  return proxy;
}

export function postJson(body) {
  return new Request("http://localhost/api/waitlist", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function rows(db) {
  return (await db.prepare("SELECT * FROM waitlist ORDER BY id").all()).results;
}
