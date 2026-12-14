const $ = (s) => document.querySelector(s);
let token = "",
  page = 0;
async function request(path, options = {}) {
  const r = await fetch("/api/admin/" + path, {
    ...options,
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
  });
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => ({}))).error ||
        "Check the token and server configuration.",
    );
  return r;
}
function add(parent, tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}
function input(card, name, value, type = "text") {
  const label = add(card, "label", name);
  const field = add(label, "input", "");
  field.value = value;
  field.type = type;
  return field;
}
function select(card, list, value) {
  const el = add(card, "select", "");
  list.forEach((s) => el.add(new Option(s, s, false, s === value)));
  return el;
}
const patch = (path, body) =>
  request(path, { method: "PATCH", body: JSON.stringify(body) });
function render(o) {
  const card = add($("main"), "article", "");
  add(
    card,
    "strong",
    o.id.slice(0, 8) +
      " · " +
      o.created +
      " UTC · ₹" +
      (o.subtotal + o.shipping),
  );
  add(card, "p", Object.values(o.customer).join(", "));
  add(card, "p", o.items.map((i) => i.name + " × " + i.qty).join(" · "));
  add(card, "p", o.events.map((e) => e.detail).join(" → ") || o.status);
  const status = select(card, [o.status, ...o.actions], o.status);
  status.ariaLabel = "Order status";
  const pay = select(
    card,
    [
      o.payment,
      ...(o.payment === "Unpaid"
        ? ["Paid"]
        : o.payment === "Paid"
          ? ["Refunded"]
          : []),
    ],
    o.payment,
  );
  pay.ariaLabel = "Manual payment record";
  const fee = input(card, "Delivery ₹", o.shipping, "number");
  fee.disabled = !!o.num;
  fee.min = 0;
  fee.max = 10000;
  const tracking = input(card, "Tracking reference", o.tracking);
  tracking.maxLength = 120;
  const btn = add(card, "button", "Save status");
  const message = add(card, "span", "");
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      await patch("orders/" + o.id, {
        status: status.value,
        payment: pay.value,
        shipping: Number(fee.value),
        tracking: tracking.value.trim(),
        revision: o.revision,
      });
      await load("Saved");
    } catch (e) {
      message.textContent = e.message;
    } finally {
      btn.disabled = false;
    }
  };
  if (o.num) {
    const download = add(card, "button", "Invoice PDF");
    download.onclick = async () => {
      try {
        const r = await request("orders/" + o.id + "/invoice");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(await r.blob());
        a.download = "AM-" + o.num + ".pdf";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      } catch (e) {
        message.textContent = e.message;
      }
    };
  }
}
async function load(note = "") {
  $("main").replaceChildren();
  $("p").textContent = "Loading…";
  try {
    const rows = await (await request("orders?page=" + page)).json();
    $("form").hidden = true;
    $("section").hidden = false;
    $("#prev").disabled = !page;
    $("#next").disabled = rows.length < 50;
    $("p").textContent =
      note || (rows.length ? "Page " + (page + 1) : "No requests yet.");
    rows.forEach(render);
    await loadStock();
  } catch (e) {
    $("p").textContent = e.message;
  }
}
async function loadStock() {
  const stocks = await (await request("stock")).json();
  $("#inventory").replaceChildren();
  for (const s of stocks) {
    const line = add($("#inventory"), "div", "");
    add(line, "strong", s.sku + " · " + s.available + " available");
    const delta = input(line, "Adjust by", 0, "number");
    add(line, "button", "Update stock").onclick = async () => {
      try {
        await patch("stock", { sku: s.sku, delta: Number(delta.value) });
        await loadStock();
      } catch (e) {
        $("p").textContent = e.message;
      }
    };
  }
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  token = $("input").value;
  $("input").value = "";
  load();
};
$("#prev").onclick = () => {
  page--;
  load();
};
$("#next").onclick = () => {
  page++;
  load();
};
$("#refresh").onclick = () => load();
$("#exit").onclick = () => location.reload();
