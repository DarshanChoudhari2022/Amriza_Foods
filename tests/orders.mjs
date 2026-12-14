import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { mkdirSync, unlinkSync } from "node:fs";
const ADMIN_TOKEN = randomUUID(),
  ORDER_DB = resolve(tmpdir(), randomUUID() + ".sqlite");
const url = "http://127.0.0.1:36847";
const server = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    ADMIN_TOKEN,
    ORDER_DB,
    ALLOW_ORDERS: "true",
    SANDBOX: "true",
    PORT: 36847,
    HOST: "127.0.0.1",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser;
try {
  await once(server.stdout, "data");
  browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(4500);
  p.on("pageerror", console.error);
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await p.goto(url, { waitUntil: "networkidle" });
  assert.equal(
    await p
      .locator(".hero")
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgb(22, 100, 69)",
  );
  await p.click('[data-save="1"]');
  await p.click('[data-filter="saved"]');
  assert.equal(await p.locator(".grid article").count(), 1);
  await p.click('[data-offer="0"]');
  assert.match(await p.innerText("dialog"), /You save ₹34/);
  await p.click('[data-remove="0"]');
  assert.doesNotMatch(await p.innerText("dialog"), /You save/);
  await p.click('[data-remove="1"]');
  await p.click('[data-remove="3"]');
  await p.click("#close");
  for (let i = 0; i < 4; i++) await p.click('[data-more="' + i + '"]');
  await p.click("#bundle");
  assert.match(await p.innerText("dialog"), /349/);
  await p.click("#checkout");
  for (const [name, v] of Object.entries({
    customer: "Sample Name",
    phone: "9000000000",
    address: "Test street",
    city: "Mumbai",
    state: "Maharashtra",
    pin: "400001",
  }))
    await p.fill('[name="' + name + '"]', v);
  await p.click("form button");
  const req = p.waitForRequest(url + "/api/orders");
  await p.click("#send");
  await p.click("#history");
  await p
    .locator("#receipts strong")
    .filter({ hasText: /Requested/ })
    .waitFor();
  const data = (await req).postDataJSON();
  const post = (payload) =>
    fetch(url + "/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  assert.equal((await post(data)).status, 200);
  assert.equal((await post({ ...data, subtotal: 1 })).status, 400);
  assert.equal(
    (await post({ ...data, customer: { ...data.customer, city: "Pune" } }))
      .status,
    409,
  );
  assert.equal((await fetch(url + "/api/admin/orders")).status, 401);
  await p.goto(url + "/admin.html");
  await p.fill("input", ADMIN_TOKEN);
  await p.click("form button");
  await p.selectOption("article select:first-of-type", "Confirmed");
  await p.click("article button");
  await p.getByText("Saved").waitFor();
  const status = await (await fetch(url + "/api/orders/" + data.id)).json();
  assert.deepEqual(status, { status: "Confirmed", subtotal: 349 });

  const adminHeaders = {
    Authorization: "Bearer " + ADMIN_TOKEN,
    "Content-Type": "application/json",
  };
  const buyer = { "X-Order-Key": data.key, "Content-Type": "application/json" };
  const path = url + "/api/orders/" + data.id;
  const adminPath = url + "/api/admin/orders/" + data.id;
  const inventory = async () =>
    (
      await (
        await fetch(url + "/api/admin/stock", { headers: adminHeaders })
      ).json()
    ).map((i) => i.available);
  assert.deepEqual(await inventory(), [49, 49, 49, 49]);
  assert.equal((await fetch(path + "/invoice")).status, 404);
  assert.equal(
    (
      await fetch(path + "/invoice", {
        headers: { "X-Order-Key": randomUUID() },
      })
    ).status,
    404,
  );
  await p.goto(url);
  await p.click("#orders");
  const pending = p.waitForEvent("download");
  await p.getByText("Download pro forma PDF").click();
  const pdf = await pending;
  assert.equal(pdf.suggestedFilename(), "AM-0000001.pdf");
  mkdirSync(resolve("work"), {recursive:true}); await pdf.saveAs(resolve("work", "sample-invoice.pdf"));
  const change = async (path, headers, body) =>
    fetch(path, { method: "PATCH", headers, body: JSON.stringify(body) });
  assert.equal(
    (await change(path, buyer, { revision: 1, status: "Packed" })).status,
    403,
  );
  assert.equal(
    (
      await change(adminPath, adminHeaders, {
        revision: 1,
        status: "Delivered",
      })
    ).status,
    409,
  );
  for (const [revision, status] of [
    [1, "Packed"],
    [2, "Dispatched"],
    [3, "Delivered"],
  ]) {
    const r = await change(adminPath, adminHeaders, {
      revision,
      status,
      tracking: "AWB123",
      payment: "Paid",
    });
    assert.equal(r.status, 200);
  }
  assert.equal(
    (await change(path, buyer, { revision: 4, status: "Return requested" }))
      .status,
    200,
  );
  assert.equal(
    (
      await change(adminPath, adminHeaders, {
        revision: 5,
        status: "Returned",
        payment: "Refunded",
      })
    ).status,
    200,
  );
  const second = { ...data, id: randomUUID(), key: randomUUID() };
  assert.equal((await post(second)).status, 201);
  assert.deepEqual(await inventory(), [48, 48, 48, 48]);
  const cancel = () =>
    change(
      url + "/api/orders/" + second.id,
      { "X-Order-Key": second.key, "Content-Type": "application/json" },
      { status: "Cancelled", revision: 0 },
    );
  assert.equal((await cancel()).status, 200);
  assert.equal((await cancel()).status, 409);
  assert.deepEqual(await inventory(), [49, 49, 49, 49]);
  assert.equal(
    (
      await post({
        ...data,
        id: randomUUID(),
        items: [1, 55, 0, 0],
        subtotal: 149 + 55 * 95,
      })
    ).status,
    409,
  );
  assert.deepEqual(await inventory(), [49, 49, 49, 49]);
  console.log(
    "Invoice, access controls, stock rollback, cancellation, delivery, return and refund records passed",
  );
  console.log(
    "Production checkout, validation, duplicate handling, status and inbox passed",
  );
  const stockUrl = url + "/api/admin/stock";
  for (const item of await (
    await fetch(stockUrl, { headers: adminHeaders })
  ).json()) {
    assert.equal(
      (
        await change(stockUrl, adminHeaders, {
          sku: item.sku,
          delta: -item.available,
        })
      ).status,
      200,
    );
  }
  await p.goto(url, { waitUntil: "networkidle" });
  assert.equal(await p.getByText("Sold out").count(), 4);
  await p.click('[data-offer="1"]');
  await p.getByText("Check quantity").waitFor();
  await p.click("#close");
  await p.click('[data-info="0"]');
  await p.click("dialog [data-add]");
  await p.getByText("Check quantity").waitFor();
  await p.click("#close");
  for (let i = 0; i < 4; i++) await p.click('[data-more="' + i + '"]');
  await p.click("#bundle");
  await p.getByText("Check quantity").waitFor();
  assert.equal(await p.innerText("#cart b"), "0");
  console.log("Sold-out products, combos and custom boxes blocked");
} finally {
  await browser?.close();
  server.kill();
  if (server.exitCode === null && server.signalCode === null)
    await once(server, "exit");
  for (const suffix of ["", "-wal", "-shm"])
    try {
      unlinkSync(ORDER_DB + suffix);
    } catch {}
}

