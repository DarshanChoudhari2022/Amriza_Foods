import { operations } from "./orders.js";
import { quote } from "./pricing.js";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { timingSafeEqual, createHash } from "node:crypto";
import { resolve, isAbsolute, sep } from "node:path";
import { spices } from "./catalog.js";
const app = express();
const {
  ADMIN_TOKEN = "",
  ORDER_DB = "",
  ALLOW_ORDERS,
  PORT = 3000,
} = process.env;
const enabled = ALLOW_ORDERS === "true";
const root = resolve("dist");
let db;
if (enabled || ORDER_DB) {
  if (
    ADMIN_TOKEN.length < 32 ||
    !isAbsolute(ORDER_DB) ||
    resolve(ORDER_DB)
      .toLowerCase()
      .startsWith(root.toLowerCase() + sep)
  )
    throw Error(
      "Set ADMIN_TOKEN (32+ characters) and ORDER_DB (absolute path outside dist).",
    );
  db = new DatabaseSync(ORDER_DB);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, customer TEXT NOT NULL, items TEXT NOT NULL, subtotal INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'Requested')`);
}
const sandbox = process.env.SANDBOX === "true";
const ops = db && operations(db, sandbox);
app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "img-src": ["'self'", "data:"],
        "upgrade-insecure-requests": null,
      },
    },
  }),
);
app.use(
  "/api",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
  express.json({ limit: "8kb" }),
);
app.get("/api/config", (req, res) =>
  res.json({ orders: enabled, sandbox, stock: ops?.stock() }),
);
const limit = (max) =>
  rateLimit({
    windowMs: 60000,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
  });
const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
app.post("/api/orders", limit(10), (req, res) => {
  if (!enabled) return res.sendStatus(503);
  const { id, customer, items, subtotal, key } = req.body || {};
  if (
    typeof id !== "string" ||
    !uuid.test(id) ||
    typeof key !== "string" ||
    !uuid.test(key) ||
    key === id ||
    !Array.isArray(items) ||
    items.length !== spices.length ||
    !items.every((q) => Number.isInteger(q) && q >= 0 && q <= 99) ||
    !items.some(Boolean) ||
    subtotal !== quote(items).subtotal
  )
    return res.sendStatus(400);
  const clean = {};
  for (const [key, max] of Object.entries({
    customer: 80,
    address: 220,
    city: 80,
    state: 80,
    phone: 10,
    pin: 6,
  })) {
    const value = customer?.[key];
    if (
      typeof value !== "string" ||
      value.trim().length < (key === "address" ? 5 : 2) ||
      value.length > max ||
      /[\x00-\x1f]/.test(value)
    )
      return res.sendStatus(400);
    clean[key] = value.trim();
  }
  if (
    !/^[6-9]\d{9}$/.test(clean.phone) ||
    !/^\d{6}$/.test(clean.pin) ||
    clean.pin.startsWith("0")
  )
    return res.sendStatus(400);

  res.status(ops.create(id, clean, items, key)).json({ id });
});
app.use("/api/orders/:id", limit(120), (req, res, next) => {
  if (!ops) return res.sendStatus(404);
  req.key = req.get("X-Order-Key");
  next();
});
app.get("/api/orders/:id", (req, res) => {
  if (!req.key) {
    const row = db
      .prepare("SELECT status,subtotal FROM orders WHERE id=?")
      .get(req.params.id);
    return row ? res.json(row) : res.sendStatus(404);
  }
  res.json(ops.read(req.params.id, req.key, false));
});
app.patch("/api/orders/:id", (req, res) =>
  res.json(ops.update(req.params.id, req.body || {}, req.key, false)),
);
app.get("/api/orders/:id/invoice", (req, res) =>
  ops.document(ops.read(req.params.id, req.key, false), res),
);
const hash = (value) => createHash("sha256").update(value).digest();
app.use("/api/admin", limit(30), (req, res, next) => {
  if (
    !db ||
    !timingSafeEqual(
      hash(req.get("authorization") || ""),
      hash("Bearer " + ADMIN_TOKEN),
    )
  )
    return res.sendStatus(401);
  next();
});
app.get("/api/admin/orders", (req, res) => {
  const page = Number(req.query.page || 0);
  if (!Number.isSafeInteger(page) || page < 0 || page > 1000000)
    return res.sendStatus(400);

  res.json(ops.list(page));
});
app.patch("/api/admin/orders/:id", (req, res) =>
  res.json(ops.update(req.params.id, req.body || {}, null, true)),
);
app.get("/api/admin/orders/:id/invoice", (req, res) =>
  ops.document(ops.read(req.params.id, null, true), res),
);
app.get("/api/admin/stock", (req, res) => res.json(ops.stock()));
app.patch("/api/admin/stock", (req, res) =>
  res.json(ops.adjust(req.body || {})),
);
app.use("/api", (req, res) => res.sendStatus(404));
app.use(
  "/assets",
  express.static(resolve(root, "assets"), { immutable: true, maxAge: "1y" }),
);
app.use(express.static(root));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.status && err.status < 500 && !err.type)
    return res.status(err.status).json({ error: err.message });
  res.sendStatus(err.status === 413 ? 413 : err.status === 400 ? 400 : 500);
});
app.listen(Number(PORT), process.env.HOST || "127.0.0.1", () =>
  console.log("Amriza listening on " + PORT),
);
