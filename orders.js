import { spices } from "./catalog.js";
import { quote } from "./pricing.js";
import { createHash } from "node:crypto";
import { invoice } from "./invoice.js";
const digest = (key) => createHash("sha256").update(String(key)).digest("hex");
const next = {
  Requested: ["Confirmed", "Cancelled"],
  Confirmed: ["Packed", "Cancelled"],
  Packed: ["Dispatched", "Cancelled"],
  Dispatched: ["Delivered", "Returned"],
  Delivered: ["Return requested"],
  "Return requested": ["Returned", "Return declined"],
  Returned: [],
  Cancelled: [],
  "Return declined": [],
};
const fail = (status, message) => {
  throw Object.assign(Error(message), { status });
};
export function operations(db, sandbox) {
  db.exec(`CREATE TABLE IF NOT EXISTS stock (sku TEXT PRIMARY KEY, available INTEGER NOT NULL CHECK(available>=0));
 CREATE TABLE IF NOT EXISTS fulfilment (id TEXT PRIMARY KEY REFERENCES orders(id),owner TEXT,shipping INTEGER NOT NULL DEFAULT 0,tracking TEXT DEFAULT '',payment TEXT DEFAULT 'Unpaid',offers TEXT,reserved INTEGER DEFAULT 1,revision INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS events(id TEXT,at TEXT DEFAULT CURRENT_TIMESTAMP,detail TEXT);
 CREATE TABLE IF NOT EXISTS documents(num INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE,issued TEXT DEFAULT CURRENT_TIMESTAMP,seller TEXT);`);
  for (const p of spices)
    db.prepare("INSERT OR IGNORE INTO stock VALUES(?,?)").run(
      p.name,
      sandbox ? 50 : 0,
    );
  db.exec(
    "INSERT OR IGNORE INTO fulfilment(id,reserved) SELECT id,0 FROM orders",
  );
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  const log = (id, detail) =>
    db.prepare("INSERT INTO events(id,detail) VALUES(?,?)").run(id, detail);
  const stock = () => db.prepare("SELECT * FROM stock").all();
  const join =
    "SELECT o.*,f.owner,f.tracking,f.payment,f.shipping,f.offers,f.revision,f.reserved,d.num,d.issued,d.seller FROM orders o JOIN fulfilment f ON f.id=o.id LEFT JOIN documents d ON d.id=o.id ";
  function parse(o) {
    if (!o) fail(404, "Order unavailable");
    const { owner, ...result } = o;
    return {
      ...result,
      items: JSON.parse(o.items),
      customer: JSON.parse(o.customer),
      offers: JSON.parse(o.offers),
      seller: JSON.parse(o.seller),
      actions: next[o.status] || [],
      events: db
        .prepare("SELECT at,detail FROM events WHERE id=? ORDER BY rowid")
        .all(o.id),
    };
  }
  function read(id, key, admin) {
    const raw = db.prepare(join + "WHERE o.id=?").get(id);
    if (!admin && (!raw?.owner || raw.owner !== digest(key)))
      fail(404, "Order unavailable");
    return parse(raw);
  }
  function create(id, customer, items, key) {
    return transaction(() => {
      const details = JSON.stringify(customer);
      const lines = JSON.stringify(
        items.flatMap((qty, i) =>
          qty ? [{ name: spices[i].name, qty, price: spices[i].price }] : [],
        ),
      );
      const prev = db
        .prepare(
          "SELECT o.*,f.owner FROM orders o JOIN fulfilment f ON o.id=f.id WHERE o.id=?",
        )
        .get(id);
      if (prev) {
        if (
          prev.customer !== details ||
          prev.items !== lines ||
          prev.owner !== digest(key)
        )
          fail(409, "Request ID already used.");
        return 200;
      }
      const pricing = quote(items);
      for (const { name, qty } of JSON.parse(lines)) {
        if (
          !db
            .prepare(
              "UPDATE stock SET available=available-? WHERE sku=? AND available>=?",
            )
            .run(qty, name, qty).changes
        )
          fail(
            409,
            "Insufficient stock for " + name + ". Please adjust your cart.",
          );
      }
      db.prepare(
        "INSERT INTO orders(id,customer,items,subtotal) VALUES(?,?,?,?)",
      ).run(id, details, lines, pricing.subtotal);
      db.prepare("INSERT INTO fulfilment(id,owner,offers) VALUES(?,?,?)").run(
        id,
        digest(key),
        JSON.stringify(pricing.applied),
      );
      log(id, "Requested");
      return 201;
    });
  }
  function update(id, body, key, admin) {
    return transaction(() => {
      const o = read(id, key, admin);
      const {
        status = o.status,
        shipping = o.shipping,
        tracking = o.tracking,
        payment = o.payment,
        revision,
      } = body;
      if (revision !== o.revision)
        fail(409, "Order changed. Refresh to see the latest details.");
      if (
        !admin &&
        (!(
          (o.status === "Requested" && status === "Cancelled") ||
          (o.status === "Delivered" && status === "Return requested")
        ) ||
          shipping !== o.shipping ||
          tracking !== o.tracking ||
          payment !== o.payment)
      )
        fail(403, "Change unavailable");
      if (status !== o.status && !o.actions.includes(status))
        fail(409, "Invalid order transition");
      if (
        !Number.isSafeInteger(shipping) ||
        shipping < 0 ||
        shipping > 10000 ||
        ((o.num || o.payment !== "Unpaid") && shipping !== o.shipping)
      )
        fail(400, "Set the agreed delivery charge before confirmation.");
      if (
        typeof tracking !== "string" ||
        tracking.length > 120 ||
        /[\x00-\x1f]/.test(tracking)
      )
        fail(400, "Check tracking reference.");
      if (payment !== o.payment) {
        if (
          !(
            o.payment === "Unpaid" &&
            payment === "Paid" &&
            !["Requested", "Cancelled", "Returned"].includes(status)
          ) &&
          !(
            o.payment === "Paid" &&
            payment === "Refunded" &&
            ["Cancelled", "Returned"].includes(status)
          )
        )
          fail(409, "Check the payment and order status.");
        log(id, "Manual payment record · " + payment);
      }
      if (status !== o.status) {
        if (status === "Confirmed") {
          const seller = {
            name: process.env.SELLER_NAME || "Amriza Foods",
            address: process.env.SELLER_ADDRESS || "",
            fssai: process.env.SELLER_FSSAI || "",
            sandbox,
          };
          db.prepare("INSERT INTO documents(id,seller) VALUES(?,?)").run(
            id,
            JSON.stringify(seller),
          );
        }
        if (status === "Cancelled" && o.reserved)
          for (const item of o.items)
            db.prepare(
              "UPDATE stock SET available=available+? WHERE sku=?",
            ).run(item.qty, item.name);
        db.prepare("UPDATE orders SET status=? WHERE id=?").run(status, id);
        log(id, status);
      }
      if (shipping !== o.shipping) log(id, "Delivery fee INR " + shipping);
      if (tracking !== o.tracking) log(id, "Tracking updated");
      db.prepare(
        "UPDATE fulfilment SET shipping=?,tracking=?,payment=?,revision=revision+1 WHERE id=?",
      ).run(shipping, tracking, payment, id);
      return read(id, key, admin);
    });
  }
  function document(o, res) {
    if (!o.num) fail(409, "Available once confirmed");
    invoice(o, res);
  }
  return {
    stock,
    create,
    read,
    update,
    document,
    list: (page) =>
      db
        .prepare(join + "ORDER BY o.rowid DESC LIMIT 50 OFFSET ?")
        .all(page * 50)
        .map(parse),
    adjust({ sku, delta }) {
      if (!Number.isSafeInteger(delta) || !delta || Math.abs(delta) > 100000)
        fail(400, "Enter a non-zero number of pouches.");
      transaction(() => {
        if (
          !db
            .prepare(
              "UPDATE stock SET available=available+? WHERE sku=? AND available+?>=0",
            )
            .run(delta, sku, delta).changes
        )
          fail(409, "Check available quantity.");
        log("stock", sku + " " + delta);
      });
      return stock();
    },
  };
}
