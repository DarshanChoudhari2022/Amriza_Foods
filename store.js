import { receipt as renderReceipt } from "./history.js";
import { quote } from "./pricing";
import { recipes, discounts } from "./recipes";
import { spices } from "./catalog";
import "./store.css";
const $ = (s) => document.querySelector(s);
const format = (n) => "₹" + n.toLocaleString("en-IN");
const lines = (fn) => spices.map(fn).join("");
const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};
const save = (key, v) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
};
const cartKey = "amriza-v1",
  historyKey = "amriza-orders";
const readCounts = () => {
  const data = read(cartKey);
  return spices.map((_, i) =>
    Number.isInteger(data?.[i]) ? Math.min(99, Math.max(0, data[i])) : 0,
  );
};
const sum = (a) => a.reduce((s, v) => s + v, 0);
const amount = (items) => quote(items).subtotal;
const image = (i) => `<img src="/${i}.webp" alt="">`;
const control = (action, i, sign, label) =>
  `<button class="round" data-${action}="${i}" aria-label="${label} ${spices[i].name}">${sign}</button>`;
export function initStore() {
  const dialog = $("dialog"),
    panel = $("#panel");
  let counts = readCounts(),
    box = spices.map(() => 0),
    saved = spices.map((_, i) => !!read("saved")?.[i]),
    filter = "all",
    live = false,
    sandbox = false,
    stock = [];
  let orders = read(historyKey);
  if (!Array.isArray(orders)) orders = [];
  const remaining = (i) =>
    live
      ? Math.min(
          99,
          stock.find((s) => s.sku === spices[i].name)?.available ?? 0,
        )
      : 99;
  function available(items) {
    const i = items.findIndex((qty, i) => qty > remaining(i));
    if (i < 0) return true;
    show(
      "<h2>Check quantity</h2><p>" +
        spices[i].name +
        " · " +
        remaining(i) +
        ' available. Please adjust your cart.</p><button class="pill" id="returnCart">View cart</button>',
    );
    $("#returnCart").onclick = cart;
    return false;
  }
  const syncStock = () =>
    fetch("/api/config")
      .then((r) => r.json())
      .then((data) => {
        live = data.orders === true;
        sandbox = !!data.sandbox;
        stock = data.stock || [];
        drawGrid();
        if (sandbox)
          $("#policy").textContent =
            "Local demo. Use fictitious details only. Test orders are stored on this computer.";
        else if (live)
          $("#policy").textContent =
            "Send an order request for manual confirmation. We will contact you to confirm availability, delivery charges and payment. No payment is collected online.";
      })
      .catch(() => {});
  syncStock();
  window.addEventListener("focus", syncStock);
  dialog.addEventListener("close", syncStock);
  function show(html) {
    panel.innerHTML = html;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    $("#close").focus();
  }
  $("#close").onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (
      !$("#close").disabled &&
      e.clientX < dialog.getBoundingClientRect().left
    )
      dialog.close();
  };
  function drawGrid() {
    const dir = Number($(".filters select").value);
    $(".grid").innerHTML =
      spices
        .map((p, i) => ({ ...p, i }))
        .filter(
          ({ i }) =>
            filter === "all" ||
            (filter === "saved"
              ? saved[i]
              : filter === (i === 0 ? "blends" : "single")),
        )
        .sort((a, b) => dir * (a.price - b.price))
        .map(
          ({ i, name, color, price }) =>
            `<article><button class="card" data-info="${i}"><span class="photo" style="background:${color}12">${image(i)}</span><h3>${name}</h3></button><button class="heart" aria-label="Save ${name}" aria-pressed="${saved[i]}" data-save="${i}">${saved[i] ? "♥" : "♡"}</button><div class="row">${format(price)} · 100 g${remaining(i) === 0 ? "Sold out" : control("add", i, "+", "Add")}</div></article>`,
        )
        .join("") || "<p>Tap a heart to save a spice here.</p>";
  }
  document.querySelectorAll("[data-filter]").forEach(
    (b) =>
      (b.onclick = () => {
        filter = b.dataset.filter;
        document
          .querySelectorAll("[data-filter]")
          .forEach((el) => el.setAttribute("aria-pressed", el === b));
        drawGrid();
      }),
  );
  $(".filters select").onchange = drawGrid;
  drawGrid();
  function drawBox() {
    const n = sum(box);
    $("#slots").innerHTML =
      lines((_, i) => image(i).repeat(box[i])) + "<span>+</span>".repeat(4 - n);
    $("#choices").innerHTML =
      lines(
        (p, i) =>
          `<div class="row">${image(i)}<div class="item">${p.name}<br>${format(p.price)}</div>${control("less", i, "−", "Remove")}${box[i]}${control("more", i, "+", "Choose")}</div>`,
      ) +
      `<button class="pill" id="bundle" ${n < 4 ? "disabled" : ""}>${n < 4 ? n + " of 4 selected" : "Add box to cart"} · ${format(amount(box))}</button>`;
    $("#bundle").onclick = () => {
      if (!available(counts.map((q, i) => q + box[i]))) return;
      counts = counts.map((q, i) => q + box[i]);
      box.fill(0);
      drawBox();
      update();
      cart();
    };
    $("#choices")
      .querySelectorAll("[data-less]")
      .forEach((b) => (b.disabled = !box[b.dataset.less]));
    $("#choices")
      .querySelectorAll("[data-more]")
      .forEach((b) => (b.disabled = n === 4));
  }
  drawBox();
  function detail(i) {
    const p = spices[i];
    show(
      `<img class="detail" src="/${i}.webp" alt=""><h2>${p.name}</h2><p>${p.note}</p><div class="row">100 g · ${format(p.price)}<button data-save="${i}">${saved[i] ? "♥ Saved" : "♡ Save"}</button></div><button class="pill" data-add="${i}">Add to cart</button>`,
    );
  }
  function update() {
    $("#cart b").textContent = sum(counts);
    $("#cart .cost").textContent = sum(counts) ? format(amount(counts)) : "";
    save(cartKey, counts);
  }
  update();
  recipes(show, (offer) => {
    if (!available(counts.map((q, i) => q + Number(offer.ids.includes(i)))))
      return;
    offer.ids.forEach((i) => counts[i]++);
    update();
    cart();
  });
  function cart() {
    show(
      "<h2>Your cart</h2>" +
        (sum(counts)
          ? lines((p, i) =>
              counts[i]
                ? `<div class="row">${image(i)}<div class="item">${p.name}<br>100 g · ${format(p.price * counts[i])}<br><button class="remove" data-remove="${i}">Remove</button></div>${control("minus", i, "−", "Decrease")}${counts[i]}${control("add", i, "+", "Increase")}</div>`
                : "",
            ) +
            `${discounts(counts)}<div class="bill"><h3>Subtotal <span>${format(amount(counts))}</span></h3><button class="pill" id="checkout">${live ? "Checkout" : "Preview checkout"}</button></div>`
          : "<p>Your cart is empty.</p>") +
        '<button class="pill secondary" id="continue">Continue shopping</button>',
    );
    panel
      .querySelectorAll("[data-add]")
      .forEach(
        (b) =>
          (b.disabled = counts[b.dataset.add] >= remaining(+b.dataset.add)),
      );
    $("#continue").onclick = () => {
      dialog.close();
      if (["#box", "#combos"].includes(location.hash)) return;
      location.hash = "shop";
      $("#shop").scrollIntoView();
    };
    if (sum(counts)) $("#checkout").onclick = () => checkout();
  }
  $("#cart").onclick = cart;
  function checkout(previous = {}) {
    if (!available(counts)) return;
    const items = [...counts],
      isLive = live;
    show(`<h2>${sandbox ? "Test checkout" : isLive ? "Checkout" : "Preview checkout"}</h2><p>${sandbox ? "Use fictitious details only. Test orders are saved locally. No payment or delivery will occur." : isLive ? "Your details will be stored to confirm and fulfil this request. Delivery charges and payment will be agreed by phone." : "Use sample details only. This preview sends no customer information."}</p><form autocomplete="off">
 <label>Full name<input name="customer" required minlength="2" maxlength="80" pattern=".*\\S.*"></label>
 <label>Mobile number<input name="phone" type="tel" required pattern="[6-9][0-9]{9}" maxlength="10" placeholder="10-digit Indian mobile"></label>
 <label>Street address<input name="address" required minlength="5" maxlength="220"></label>
 <label>City<input name="city" required minlength="2" maxlength="80"></label>
 <label>State or union territory<input name="state" required minlength="2" maxlength="80"></label>
 <label>PIN code<input name="pin" required inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6"></label>
 <button class="pill">Review order · ${format(amount(items))}</button></form><button id="back" class="pill secondary">Back to cart</button>`);
    $("#back").onclick = cart;
    const form = $("form");
    for (const [key, v] of Object.entries(previous))
      form.elements.namedItem(key).value = v;
    form.onsubmit = (e) => {
      e.preventDefault();
      const customer = Object.fromEntries(new FormData(form));
      show(
        `<h2>${isLive ? "Review order" : "Order preview"}</h2><p id="address"></p>` +
          lines((p, i) =>
            items[i]
              ? `<div class="row">${p.name} × ${items[i]}<b>${format(p.price * items[i])}</b></div>`
              : "",
          ) +
          `${discounts(items)}<h3>Subtotal ${format(amount(items))}</h3><p>${isLive ? "Delivery charge pending confirmation. No payment due now." : "Preview only. No order placed or payment taken."}</p><div role="alert"></div>${isLive ? '<button class="pill" id="send">Send order request</button>' : ""}<button class="pill secondary" id="edit">Edit details</button><button class="pill secondary" id="back">Return to cart</button>`,
      );
      $("#address").textContent = Object.values(customer).join(", ");
      $("#edit").onclick = () => checkout(customer);
      $("#back").onclick = cart;
      if (!isLive) return;
      const id = crypto.randomUUID(),
        key = crypto.randomUUID();
      $("#send").onclick = async () => {
        const send = $("#send");
        send.disabled = true;
        $("#edit").disabled = true;
        $("#back").disabled = true;
        $("#close").disabled = true;
        dialog.oncancel = (e) => e.preventDefault();
        try {
          const response = await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id,
              key,
              items,
              customer,
              subtotal: amount(items),
            }),
            signal: AbortSignal.timeout(12000),
          });
          if (!response.ok)
            throw Error(
              response.status === 409
                ? (await response.json()).error
                : response.status === 400
                  ? "Check your address and quantities, then try again."
                  : "Unable to confirm. Retry here with the same request.",
            );
          const receipt = await response.json();
          if (receipt.id !== id) throw Error();
          orders.unshift({ id, key });
          save(historyKey, orders.slice(0, 30));
          counts.fill(0);
          update();
          show(
            "<h2>Request received</h2><p>Reference " +
              id.slice(0, 8) +
              ' · Awaiting confirmation. No payment has been taken.</p><button class="pill" id="history">My orders</button>',
          );
          $("#history").onclick = history;
          $("#close").disabled = false;
          $("#history").focus();
        } catch (err) {
          syncStock();
          panel.querySelector("[role=alert]").textContent =
            err.name === "Error" && err.message
              ? err.message
              : "Could not verify receipt. Retry here to avoid duplicates.";
          send.disabled = false;
          $("#edit").disabled = false;
          $("#back").disabled = false;
        } finally {
          $("#close").disabled = false;
          dialog.oncancel = null;
        }
      };
    };
  }
  function history() {
    show(
      '<h2>My orders</h2><p>Requests made on this device</p><div id="receipts"></div>',
    );
    if (!orders.length) $("#receipts").textContent = "No requests yet.";

    for (const entry of orders.slice(0, 30)) {
      if (!entry) continue;
      const row = document.createElement("article");
      row.textContent = "Checking…";
      $("#receipts").append(row);
      renderReceipt(row, entry);
    }
    const refresh = document.createElement("button");
    refresh.textContent = "Refresh orders";
    refresh.className = "pill";
    refresh.onclick = history;
    panel.append(refresh);
  }
  $("#orders").onclick = history;
  $("#search").onclick = () => {
    show(
      '<h2>Search spices</h2><input type="search" placeholder="Search by name" aria-label="Search by name"><div id="results"></div>',
    );
    const input = $("input");
    input.oninput = () =>
      ($("#results").innerHTML =
        lines((p, i) =>
          p.name.toLowerCase().includes(input.value.trim().toLowerCase())
            ? `<button class="row" style="width:100%" data-info="${i}">${image(i)}${p.name} <b>${format(p.price)}</b></button>`
            : "",
        ) || "No spices found.");
    input.focus();
    input.oninput();
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"),
      d = b?.dataset;
    if (!d) return;
    if (d.info !== undefined) detail(+d.info);
    if (d.save !== undefined) {
      saved[d.save] = !saved[d.save];
      save("saved", saved);
      drawGrid();
      if (dialog.open) detail(+d.save);
    }
    const j = d.more ?? d.less;
    if (j !== undefined) {
      box[j] += d.more !== undefined ? 1 : -1;
      drawBox();
    }
    const i = d.add ?? d.minus ?? d.remove;
    if (i !== undefined) {
      if (
        d.add !== undefined &&
        !available(counts.map((q, index) => q + Number(index === +i)))
      )
        return;
      counts[i] =
        d.remove !== undefined
          ? 0
          : Math.min(
              99,
              Math.max(0, counts[i] + (d.add !== undefined ? 1 : -1)),
            );
      update();
      cart();
    }
  });
  return { detail };
}
