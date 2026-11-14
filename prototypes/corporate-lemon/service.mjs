import { randomUUID, createHash } from "node:crypto";

// Synthetic demonstration contract. NOT a Corporate Lemon request specification.
export const catalog = {
  version: "synthetic-v1",
  restaurant: "demo-a",
  location: "demo-location-a",
  tables: ["T1", "T2"],
  currency: "PKR",
  taxBps: 1000,
  serviceMinor: 5000,
  items: [
    {
      id: "demo-bowl",
      name: "Garden bowl",
      priceMinor: 45000,
      available: true,
      variants: { regular: 0, large: 12000 },
      modifiers: { extraCheese: 4000 },
    },
    {
      id: "demo-tea",
      name: "Mint tea",
      priceMinor: 18000,
      available: true,
      variants: { regular: 0 },
      modifiers: {},
    },
    {
      id: "demo-sold-out",
      name: "Unavailable sample",
      priceMinor: 20000,
      available: false,
      variants: { regular: 0 },
      modifiers: {},
    },
  ],
};
export class OrderError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}
const fail = (code, status) => {
  throw new OrderError(code, status);
};
const exact = (v, keys) =>
  v &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  Object.keys(v).every((k) => keys.includes(k));

// No fetch, sockets, credentials or external endpoint. In-memory mock only.
export class MockAdapter {
  receipts = new Map();
  calls = 0;
  async submit(order, scenario) {
    this.calls++;
    if (scenario === "fail-before-send")
      throw Object.assign(new Error("mock unavailable"), {
        definitelyNotSent: true,
      });
    const key = order.restaurant + ":" + order.id;
    if (!this.receipts.has(key))
      this.receipts.set(key, {
        reference: "MOCK-" + order.id,
        status: scenario === "reject" ? "rejected" : "received",
      });
    if (scenario === "timeout-after-receive")
      throw new Error("ambiguous timeout");
    return structuredClone(this.receipts.get(key));
  }
  async lookup(order) {
    return structuredClone(
      this.receipts.get(order.restaurant + ":" + order.id) ?? null,
    );
  }
  accept(order) {
    const r = this.receipts.get(order.restaurant + ":" + order.id);
    if (!r || r.status === "rejected") fail("cannot_accept", 409);
    r.status = "accepted";
  }
}

export class OrderService {
  orders = new Map();
  requests = new Map();
  audit = [];
  constructor(adapter = new MockAdapter()) {
    this.adapter = adapter;
  }
  context(ctx) {
    if (!ctx || !["demo-a", "demo-b"].includes(ctx.restaurant) || !ctx.visitor)
      fail("demo_session_required", 401);
  }
  validate(ctx, body) {
    this.context(ctx);
    if (
      !exact(body, [
        "restaurant",
        "location",
        "table",
        "menuVersion",
        "items",
        "notes",
        "scenario",
      ]) ||
      body.restaurant !== ctx.restaurant ||
      body.restaurant !== catalog.restaurant ||
      body.location !== catalog.location
    )
      fail("restaurant_or_location_mismatch", 403);
    if (body.menuVersion !== catalog.version)
      fail("menu_changed_review_again", 409);
    if (!catalog.tables.includes(body.table)) fail("invalid_table");
    if (typeof body.notes !== "string" || body.notes.length > 200)
      fail("invalid_notes");
    if (
      ![
        "success",
        "reject",
        "fail-before-send",
        "timeout-after-receive",
      ].includes(body.scenario)
    )
      fail("invalid_mock_scenario");
    if (
      !Array.isArray(body.items) ||
      body.items.length < 1 ||
      body.items.length > 10
    )
      fail("invalid_items");
    const seen = new Set();
    const items = body.items.map((line) => {
      if (
        !exact(line, ["itemId", "quantity", "variant", "modifiers"]) ||
        !Number.isInteger(line.quantity) ||
        line.quantity < 1 ||
        line.quantity > 20 ||
        !Array.isArray(line.modifiers) ||
        line.modifiers.length > 5
      )
        fail("invalid_line");
      const item = catalog.items.find((i) => i.id === line.itemId);
      if (!item || !item.available) fail("item_unavailable");
      if (
        !Object.hasOwn(item.variants, line.variant) ||
        line.modifiers.some((m) => !Object.hasOwn(item.modifiers, m)) ||
        new Set(line.modifiers).size !== line.modifiers.length
      )
        fail("invalid_options");
      const modifiers = [...line.modifiers].sort(),
        key = JSON.stringify([item.id, line.variant, modifiers]);
      if (seen.has(key)) fail("duplicate_line");
      seen.add(key);
      // Tenant-scoped synthetic mapping: never trust a browser-supplied external item ID.
      const externalItemId = {
        "demo-bowl": "MOCK-A-BOWL",
        "demo-tea": "MOCK-A-TEA",
      }[item.id];
      if (!externalItemId) fail("mapping_missing", 409);
      return {
        itemId: item.id,
        externalItemId,
        quantity: line.quantity,
        variant: line.variant,
        modifiers,
        unitMinor:
          item.priceMinor +
          item.variants[line.variant] +
          modifiers.reduce((s, m) => s + item.modifiers[m], 0),
      };
    });
    const subtotalMinor = items.reduce(
        (s, i) => s + i.quantity * i.unitMinor,
        0,
      ),
      taxMinor = Math.round((subtotalMinor * catalog.taxBps) / 10000);
    return {
      restaurant: ctx.restaurant,
      location: body.location,
      table: body.table,
      menuVersion: body.menuVersion,
      items,
      notes: body.notes,
      scenario: body.scenario,
      currency: "PKR",
      paymentStatus: "unpaid",
      subtotalMinor,
      taxMinor,
      serviceMinor: catalog.serviceMinor,
      totalMinor: subtotalMinor + taxMinor + catalog.serviceMinor,
    };
  }
  event(order, action) {
    this.audit.push({
      orderId: order.id,
      restaurant: order.restaurant,
      action,
      at: new Date().toISOString(),
    });
  }
  view(order) {
    const { notes, visitor, scenario, retryPromise, ...safe } = order;
    return structuredClone(safe);
  }
  get(ctx, id) {
    this.context(ctx);
    const o = this.orders.get(id);
    if (!o || o.restaurant !== ctx.restaurant || o.visitor !== ctx.visitor)
      fail("order_not_found", 404);
    return o;
  }
  async submit(ctx, body, key) {
    this.context(ctx);
    if (typeof key !== "string" || !/^[a-zA-Z0-9-]{8,80}$/.test(key))
      fail("invalid_idempotency_key");
    const canonical = this.validate(ctx, body),
      hash = createHash("sha256")
        .update(JSON.stringify(canonical))
        .digest("hex"),
      scope = JSON.stringify([ctx.restaurant, ctx.visitor, key]);
    const existing = this.requests.get(scope);
    if (existing) {
      if (existing.hash !== hash) fail("idempotency_conflict", 409);
      return this.view(await existing.promise);
    }
    const order = {
      ...canonical,
      id: randomUUID(),
      visitor: ctx.visitor,
      status: "received_by_zaqoota",
      externalReference: null,
    };
    this.orders.set(order.id, order);
    this.event(order, "received_by_zaqoota");
    const promise = Promise.resolve().then(() => this.deliver(order));
    this.requests.set(scope, { hash, promise });
    return this.view(await promise);
  }
  async deliver(order) {
    try {
      const receipt = await this.adapter.submit(order, order.scenario);
      this.applyReceipt(order, receipt);
    } catch (error) {
      order.status = error.definitelyNotSent
        ? "retryable_failure"
        : "delivery_unknown";
      this.event(order, order.status);
    }
    return order;
  }
  applyReceipt(order, receipt) {
    if (
      !receipt?.reference ||
      !["received", "accepted", "rejected"].includes(receipt.status)
    ) {
      order.status = "delivery_unknown";
      this.event(order, order.status);
      return;
    }
    order.externalReference = receipt.reference;
    order.status = {
      received: "sent_to_mock_restaurant",
      accepted: "accepted_by_mock_restaurant",
      rejected: "rejected_by_mock_restaurant",
    }[receipt.status];
    this.event(order, order.status);
  }
  async reconcile(ctx, id) {
    const order = this.get(ctx, id);
    const receipt = await this.adapter.lookup(order);
    if (receipt) this.applyReceipt(order, receipt);
    return this.view(order);
  }
  retry(ctx, id) {
    const order = this.get(ctx, id);
    if (order.retryPromise) return order.retryPromise;
    if (order.status !== "retryable_failure")
      fail("retry_not_safe_reconcile_first", 409);
    order.scenario = "success";
    order.status = "received_by_zaqoota";
    order.retryPromise = this.deliver(order)
      .then((o) => this.view(o))
      .finally(() => {
        delete order.retryPromise;
      });
    return order.retryPromise;
  }
  async acceptMock(ctx, id) {
    const order = this.get(ctx, id);
    this.adapter.accept(order);
    return this.reconcile(ctx, id);
  }
}
