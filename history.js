export async function receipt(row, entry) {
  const { id, key } = typeof entry === "string" ? { id: entry } : entry;
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  const url = "/api/orders/" + id;
  const headers = key ? { "X-Order-Key": key } : {};
  const add = (tag, value) => {
    const el = document.createElement(tag);
    el.textContent = value;
    row.append(el);
    return el;
  };
  try {
    const response = await fetch(url, { headers });
    if (!response.ok) throw Error();
    const o = await response.json();
    row.replaceChildren();
    add(
      "strong",
      id.slice(0, 8) +
        " · " +
        o.status +
        " · ₹" +
        (o.subtotal + (o.shipping || 0)),
    );
    if (!key) return;
    add("p", o.items.map((i) => i.name + " × " + i.qty).join(" · "));
    add("div", "Payment " + o.payment + " · Delivery ₹" + o.shipping);
    if (o.tracking) add("div", "Tracking " + o.tracking);
    const timeline = add("details", "");
    const summary = document.createElement("summary");
    summary.textContent = "Order history";
    timeline.append(summary);
    for (const event of o.events) {
      const line = document.createElement("div");
      line.textContent = event.at + " UTC · " + event.detail;
      timeline.append(line);
    }
    if (o.num) {
      add("button", "Download pro forma PDF").onclick = async (e) => {
        const button = e.currentTarget;
        button.disabled = true;
        try {
          const r = await fetch(url + "/invoice", { headers });
          if (!r.ok) throw Error();
          const a = document.createElement("a");
          a.href = URL.createObjectURL(await r.blob());
          a.download = "AM-" + String(o.num).padStart(7, "0") + ".pdf";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        } catch {
          button.textContent = "Download failed · retry";
        } finally {
          button.disabled = false;
        }
      };
    } else if (o.status === "Requested")
      add("small", "Invoice available after confirmation.");
    if (["Requested", "Delivered"].includes(o.status)) {
      const cancel = o.status === "Requested";
      add("button", cancel ? "Cancel request" : "Request return").onclick =
        async (e) => {
          const btn = e.currentTarget;
          if (!btn.dataset.confirm) {
            btn.dataset.confirm = "yes";
            btn.textContent = cancel
              ? "Confirm cancellation"
              : "Confirm return request";
            return;
          }
          btn.disabled = true;
          try {
            const r = await fetch(url, {
              method: "PATCH",
              headers: { ...headers, "Content-Type": "application/json" },
              body: JSON.stringify({
                revision: o.revision,
                status: cancel ? "Cancelled" : "Return requested",
              }),
            });
            if (!r.ok) throw Error();
            await receipt(row, entry);
          } catch {
            btn.textContent = "Update failed · refresh orders";
          }
        };
    }
  } catch {
    row.textContent = "Order unavailable. Please refresh.";
  }
}
