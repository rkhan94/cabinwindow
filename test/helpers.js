import { getPlatformProxy } from "wrangler";
import { readFileSync, readdirSync } from "node:fs";

// A fresh in-memory copy of the D1 database, with every migration applied in order.
export async function freshDb() {
  const proxy = await getPlatformProxy({ persist: false });
  const dir = new URL("../migrations/", import.meta.url);
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    const sql = readFileSync(new URL(file, dir), "utf8").split("\n").filter((l) => !l.trim().startsWith("--")).join(" ");
    for (const stmt of sql.split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean)) {
      await proxy.env.DB.exec(stmt);
    }
  }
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
