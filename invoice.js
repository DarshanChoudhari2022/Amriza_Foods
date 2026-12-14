import PDFDocument from "pdfkit";
import { resolve } from "node:path";
export function invoice(o, res) {
  const number = "AM-" + String(o.num).padStart(7, "0");
  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    info: { Title: "Amriza " + number },
  });
  res.type("application/pdf").attachment(number + ".pdf");
  doc.pipe(res);
  for (const weight of [400, 700])
    doc.registerFont(
      String(weight),
      resolve(
        "node_modules/@fontsource/noto-sans/files/noto-sans-latin-" +
          weight +
          "-normal.woff",
      ),
    );
  const dark = "#103e24",
    green = "#1b7031";
  const text = (
    str,
    x,
    y,
    width,
    size = 10,
    bold = false,
    align = "left",
    color = dark,
  ) =>
    doc
      .font(bold ? "700" : "400")
      .fontSize(size)
      .fillColor(color)
      .text(String(str), x, y, { width, align });
  doc.image("dist/brand.png", 40, 36, { width: 110 });
  text("PRO FORMA INVOICE", 200, 32, 354, 20, true, "right");
  text(
    number +
      "    /    " +
      new Date(o.issued.replace(" ", "T") + "Z").toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
      }),
    200,
    63,
    354,
    11,
    false,
    "right",
  );
  doc.rect(40, 95, 514, 28).fill("#ffedc5");
  text(
    (o.seller.sandbox ? "SAMPLE   /   " : "") +
      "NOT A TAX INVOICE     •     " +
      o.status.toUpperCase() +
      "     /     " +
      o.payment.toUpperCase(),
    48,
    102,
    498,
    9,
    true,
    "center",
  );
  text("SELLER", 40, 145, 240, 9, true, "left", green);
  text("BILL & SHIP TO", 308, 145, 245, 9, true, "left", green);
  const c = o.customer;
  text(
    [
      o.seller.name,
      o.seller.address,
      o.seller.fssai && "FSSAI " + o.seller.fssai,
    ]
      .filter(Boolean)
      .join("\n"),
    40,
    163,
    240,
    10,
  );
  let y = doc.y;
  text(
    [
      c.customer,
      c.address,
      c.city + ", " + c.state + " " + c.pin,
      c.phone,
    ].join("\n"),
    308,
    163,
    245,
    10,
  );
  y = Math.max(doc.y, y, 244) + 18;
  doc.rect(40, y, 514, 28).fill(dark);
  const line = (cells, top, heading = false) =>
    cells.forEach((s, i) =>
      text(
        s,
        [50, 285, 366, 455][i],
        top,
        [222, 60, 74, 89][i],
        10,
        heading,
        i ? "right" : "left",
        heading ? "white" : dark,
      ),
    );
  line(
    ["Spice · 100 g pouch", "Qty", "Unit (INR)", "Total (INR)"],
    y + 7,
    true,
  );
  y += 35;
  for (const item of o.items) {
    line([item.name, item.qty, item.price, item.qty * item.price], y);
    y += 25;
  }
  doc.rect(40, y, 514, 1).fill("#e6ddc8");
  y += 12;
  const pair = (label, value) => {
    text(label, 50, y, 350);
    text(value, 405, y, 139, 10, true, "right");
    y += 21;
  };
  const regular = o.items.reduce((s, i) => s + i.qty * i.price, 0);
  pair("Products", regular);
  if (o.offers)
    for (const a of o.offers)
      pair(a.name + " combo × " + a.qty, "−" + a.saving);
  else if (regular !== o.subtotal)
    pair("Combo savings", "−" + (regular - o.subtotal));
  pair("Delivery", o.shipping);
  doc.rect(40, y, 514, 39).fill("#e5efda");
  text("Order total", 50, y + 9, 220, 13, true);
  text("INR " + (o.subtotal + o.shipping), 280, y + 9, 264, 13, true, "right");
  text("Order reference   " + o.id, 40, 760, 514, 9);
  text(
    "For order review only. No payment is collected by this document.",
    40,
    782,
    514,
    9,
  );
  doc.end();
}
