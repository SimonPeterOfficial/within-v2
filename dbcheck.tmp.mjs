// Temporary DB connectivity check — deleted after use.
import { readFileSync } from "node:fs";
import { Client } from "@neondatabase/serverless";

const envText = readFileSync(".env.local", "utf8");
const match = envText.match(/DATABASE_URL="([^"]+)"/);
if (!match) throw new Error("DATABASE_URL not found");
const url = match[1];

const client = new Client({ connectionString: url });
try {
  const res = await client.query("select count(*) as n from users");
  console.log("DB OK, users:", res.rows[0].n);
} catch (e) {
  console.log("DB FAIL:", e.message);
} finally {
  await client.end().catch(() => {});
}
