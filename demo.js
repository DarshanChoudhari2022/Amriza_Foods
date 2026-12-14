import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
const dir = join(homedir(), ".amriza-demo");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const path = join(dir, "admin-token.txt");
if (!existsSync(path))
  writeFileSync(path, randomBytes(32).toString("hex"), {
    flag: "wx",
    mode: 0o600,
  });
Object.assign(process.env, {
  HOST: "127.0.0.1",
  PORT: "3017",
  ORDER_DB: join(dir, "orders.sqlite"),
  ADMIN_TOKEN: readFileSync(path, "utf8").trim(),
  ALLOW_ORDERS: "true",
  SANDBOX: "true",
});
console.log("Local demo only. Admin token file: " + path);
await import("./server.js");
