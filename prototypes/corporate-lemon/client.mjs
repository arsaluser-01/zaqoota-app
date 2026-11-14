const $ = (id) => document.getElementById(id),
  money = (n) =>
    `Rs ${(n / 100).toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;
let menu,
  order,
  key = crypto.randomUUID(),
  snapshot,
  busy = false,
  transportUncertain = false;
const lines = new Map();
const labels = {
  received_by_zaqoota: [
    "Received by Zaqoota",
    "Not yet delivered to a restaurant.",
  ],
  sent_to_mock_restaurant: [
    "Sent to mock restaurant",
    "Mock receipt confirmed. Waiting for explicit mock restaurant acceptance.",
  ],
  accepted_by_mock_restaurant: [
    "Accepted by mock restaurant",
    "Synthetic acknowledgement only. No order reached Corporate Lemon.",
  ],
  rejected_by_mock_restaurant: [
    "Rejected by mock restaurant",
    "Do not treat this as accepted. No payment was collected.",
  ],
  retryable_failure: [
    "Not sent · retry available",
    "Mock connection failed before delivery. Retry retains the same order and reference.",
  ],
  delivery_unknown: [
    "Delivery uncertain · check receipt",
    "The receiver may have saved it. Do not create a replacement order; check its receipt first.",
  ],
};
async function api(path, body) {
  const r = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: body
      ? { "Content-Type": "application/json", "Idempotency-Key": key }
      : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const value = await r.json();
  if (!r.ok) {
    const error = new Error(value.error);
    error.httpStatus = r.status;
    throw error;
  }
  return value;
}
function el(tag, text) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  return e;
}
function totals() {
  let sub = 0;
  for (const item of menu.items) {
    const l = lines.get(item.id);
    if (l?.quantity)
      sub +=
        l.quantity *
        (item.priceMinor +
          item.variants[l.variant] +
          l.modifiers.reduce((s, m) => s + item.modifiers[m], 0));
  }
  const tax = Math.round((sub * menu.taxBps) / 10000),
    service = sub ? menu.serviceMinor : 0;
  $("totals").replaceChildren(
    ...[
      ["Subtotal", sub],
      ["Demo tax (10%)", tax],
      ["Demo service", service],
      ["Total · unpaid", sub + tax + service],
    ].map(([name, n]) => {
      const row = el("div");
      row.className = "money-row";
      row.append(el("span", name), el("span", money(n)));
      return row;
    }),
  );
  $("send").disabled = busy || !sub || !$("confirm").checked || !!order;
}
function renderOrder(o) {
  order = o;
  const [title, note] = labels[o.status];
  $("status").textContent = title;
  $("status-note").textContent = note;
  const received = true,
    sent = ["sent_to_mock_restaurant", "accepted_by_mock_restaurant"].includes(
      o.status,
    ),
    accepted = o.status === "accepted_by_mock_restaurant";
  for (const [id, done] of [
    ["received", received],
    ["sent", sent],
    ["accepted", accepted],
  ])
    $("step-" + id).classList.toggle("done", done);
  $("receipt").replaceChildren(
    ...[
      ["Local reference", o.id],
      [
        "Mock receiver reference",
        o.externalReference ?? "No confirmed receipt",
      ],
      ["Server-validated total", money(o.totalMinor)],
      ["Payment", o.paymentStatus],
    ].flatMap(([k, v]) => [el("dt", k), el("dd", v)]),
  );
  $("retry").disabled = o.status !== "retryable_failure";
  $("reconcile").disabled = false;
  $("accept").disabled = ![
    "sent_to_mock_restaurant",
    "delivery_unknown",
  ].includes(o.status);
  for (const e of document.querySelectorAll(
    "#menu input,#menu select,#table,#notes,#scenario,#confirm",
  ))
    e.disabled = true;
  totals();
}
async function action(fn) {
  if (busy) return;
  busy = true;
  $("error").textContent = "";
  $("send").textContent = "Checking local receiver…";
  for (const id of ["send", "retry", "reconcile", "accept"])
    $(id).disabled = true;
  try {
    renderOrder(await fn());
    transportUncertain = false;
  } catch (e) {
    transportUncertain = !e.httpStatus && !!snapshot;
    if (transportUncertain) {
      $("status").textContent = "Delivery unconfirmed";
      $("status-note").textContent =
        "Keep this session open. Retry the original request with its same key; do not start another cart.";
      for (const el of document.querySelectorAll(
        "#menu input,#menu select,#table,#notes,#scenario,#confirm",
      ))
        el.disabled = true;
    }
    $("error").textContent =
      e.message +
      " · No success is assumed. Reuse the same request when checking delivery.";
  } finally {
    busy = false;
    $("send").textContent = transportUncertain
      ? "Retry original request · same key"
      : "Send to local mock receiver";
    if (order) renderOrder(order);
    else totals();
  }
}
$("send").onclick = () =>
  action(() => {
    snapshot ??= {
      restaurant: menu.restaurant,
      location: menu.location,
      menuVersion: menu.version,
      table: $("table").value,
      notes: $("notes").value,
      scenario: $("scenario").value,
      items: [...lines.values()].filter((l) => l.quantity > 0),
    };
    return api("/api/orders", snapshot);
  });
for (const [button, actionName] of [
  ["reconcile", "reconcile"],
  ["retry", "retry"],
  ["accept", "accept-mock"],
])
  $(button).onclick = () =>
    action(() => api(`/api/orders/${order.id}/${actionName}`, {}));
$("new").onclick = () => {
  if (
    transportUncertain ||
    (order &&
      ["delivery_unknown", "sent_to_mock_restaurant"].includes(order.status))
  ) {
    $("error").textContent =
      "Check or resolve the existing mock receipt before starting a new order.";
    return;
  }
  location.reload();
};
$("theme").onclick = () => document.body.classList.toggle("dark");
$("confirm").onchange = totals;
try {
  menu = await api("/api/catalog");
  $("menu").replaceChildren(
    ...menu.items.map((item) => {
      const box = el("div");
      box.className = "dish";
      const top = el("div");
      top.className = "dish-top";
      const info = el("div");
      info.append(
        el("h3", item.name),
        el(
          "p",
          item.available
            ? money(item.priceMinor)
            : "Unavailable · cannot order",
        ),
      );
      const quantity = el("input");
      quantity.type = "number";
      quantity.min = 0;
      quantity.max = 20;
      quantity.value = 0;
      quantity.disabled = !item.available;
      quantity.setAttribute("aria-label", item.name + " quantity");
      top.append(info, quantity);
      box.append(top);
      const line = {
        itemId: item.id,
        quantity: 0,
        variant: "regular",
        modifiers: [],
      };
      lines.set(item.id, line);
      quantity.oninput = () => {
        line.quantity = Number(quantity.value);
        totals();
      };
      const opts = el("div");
      opts.className = "options";
      const variantLabel = el("label", "Size");
      const variant = el("select");
      variant.setAttribute("aria-label", item.name + " size");
      for (const v of Object.keys(item.variants)) {
        const option = el(
          "option",
          v + (item.variants[v] ? " + " + money(item.variants[v]) : ""),
        );
        option.value = v;
        variant.append(option);
      }
      variant.onchange = () => {
        line.variant = variant.value;
        totals();
      };
      variantLabel.append(variant);
      opts.append(variantLabel);
      if (item.modifiers.extraCheese) {
        const label = el("label"),
          check = el("input");
        check.type = "checkbox";
        check.onchange = () => {
          line.modifiers = check.checked ? ["extraCheese"] : [];
          totals();
        };
        label.append(
          check,
          el("span", "Extra cheese + " + money(item.modifiers.extraCheese)),
        );
        opts.append(label);
      }
      box.append(opts);
      return box;
    }),
  );
  totals();
} catch (e) {
  $("menu").textContent =
    "Sample menu failed to load. Restart the local demo and reload.";
  $("error").textContent = e.message;
}
