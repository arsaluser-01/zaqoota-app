import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { OrderService, MockAdapter, catalog } from "./service.mjs";
import { createDemoServer } from "./server.mjs";
const a = { restaurant: "demo-a", visitor: "visitor-a" },
  b = { restaurant: "demo-b", visitor: "visitor-b" };
const body = (patch = {}) => ({
  restaurant: "demo-a",
  location: "demo-location-a",
  table: "T1",
  menuVersion: catalog.version,
  notes: "synthetic note",
  scenario: "success",
  items: [
    {
      itemId: "demo-bowl",
      quantity: 2,
      variant: "large",
      modifiers: ["extraCheese"],
    },
  ],
  ...patch,
});
test("server calculates integer prices, modifiers, tax and service; payment remains unpaid", async () => {
  const o = await new OrderService().submit(a, body(), "request-001");
  assert.equal(o.totalMinor, 139200);
  assert.equal(o.paymentStatus, "unpaid");
  assert.equal(o.items[0].externalItemId, "MOCK-A-BOWL");
  assert.equal(o.status, "sent_to_mock_restaurant");
  assert.equal(o.notes, undefined);
});
test("20 simultaneous identical requests produce one receiver call/order", async () => {
  const s = new OrderService(),
    out = await Promise.all(
      Array.from({ length: 20 }, () => s.submit(a, body(), "request-001")),
    );
  assert.equal(new Set(out.map((o) => o.id)).size, 1);
  assert.equal(s.adapter.calls, 1);
  assert.equal(s.orders.size, 1);
});
test("same key with different content conflicts; no second order", async () => {
  const s = new OrderService();
  await s.submit(a, body(), "request-001");
  await assert.rejects(s.submit(a, body({ table: "T2" }), "request-001"), {
    code: "idempotency_conflict",
  });
  assert.equal(s.orders.size, 1);
});
test("tenant and visitor scoped order reads and operations deny foreign context", async () => {
  const s = new OrderService(),
    o = await s.submit(a, body(), "request-001");
  for (const c of [b, { ...a, visitor: "another" }]) {
    assert.throws(() => s.get(c, o.id), { code: "order_not_found" });
    await assert.rejects(s.reconcile(c, o.id), { code: "order_not_found" });
    await assert.rejects(s.acceptMock(c, o.id), { code: "order_not_found" });
  }
  await assert.rejects(s.submit(b, body(), "request-001"), {
    code: "restaurant_or_location_mismatch",
  });
});
test("reject injected client prices, paid status, location/table/version changes", async () => {
  for (const patch of [
    { totalMinor: 1 },
    { paymentStatus: "paid" },
    { location: "foreign" },
    { table: "999" },
    { menuVersion: "old" },
  ]) {
    const s = new OrderService();
    await assert.rejects(s.submit(a, body(patch), "request-001"));
    assert.equal(s.adapter.calls, 0);
  }
});
test("reject unavailable/foreign items, invalid quantities/options, duplicate lines and missing auth", async () => {
  const line = body().items[0];
  for (const item of [
    { ...line, itemId: "demo-sold-out" },
    { ...line, itemId: "foreign" },
    { ...line, quantity: 0 },
    { ...line, quantity: 1.5 },
    { ...line, quantity: 21 },
    { ...line, variant: "unknown" },
    { ...line, modifiers: ["foreign"] },
  ])
    await assert.rejects(
      new OrderService().submit(a, body({ items: [item] }), "request-001"),
    );
  await assert.rejects(
    new OrderService().submit(a, body({ items: [line, line] }), "request-001"),
  );
  await assert.rejects(new OrderService().submit(null, body(), "request-001"), {
    code: "demo_session_required",
  });
});
test("receipt is not acceptance; explicit mock acknowledgement required", async () => {
  const s = new OrderService(),
    o = await s.submit(a, body(), "request-001");
  assert.equal(o.status, "sent_to_mock_restaurant");
  assert.equal(
    (await s.acceptMock(a, o.id)).status,
    "accepted_by_mock_restaurant",
  );
});
test("ambiguous timeout reconciles receipt without resending", async () => {
  const s = new OrderService(),
    o = await s.submit(
      a,
      body({ scenario: "timeout-after-receive" }),
      "request-001",
    );
  assert.equal(o.status, "delivery_unknown");
  assert.throws(() => s.retry(a, o.id), {
    code: "retry_not_safe_reconcile_first",
  });
  assert.equal((await s.reconcile(a, o.id)).status, "sent_to_mock_restaurant");
  assert.equal(s.adapter.calls, 1);
});
test("known pre-send failure safely retries same local reference and locks concurrent retries", async () => {
  const s = new OrderService(),
    o = await s.submit(
      a,
      body({ scenario: "fail-before-send" }),
      "request-001",
    );
  assert.equal(o.status, "retryable_failure");
  const out = await Promise.all([s.retry(a, o.id), s.retry(a, o.id)]);
  assert.equal(out[0].id, o.id);
  assert.equal(out[1].id, o.id);
  assert.equal(s.adapter.calls, 2);
  assert.equal(s.orders.size, 1);
});
test("mock rejection never becomes acceptance or payment", async () => {
  const s = new OrderService(),
    o = await s.submit(a, body({ scenario: "reject" }), "request-001");
  assert.equal(o.status, "rejected_by_mock_restaurant");
  await assert.rejects(s.acceptMock(a, o.id));
  assert.equal(o.paymentStatus, "unpaid");
});
test("safe audit excludes notes/customer records and malformed receiver is uncertain", async () => {
  const adapter = new MockAdapter();
  adapter.submit = async () => ({});
  const s = new OrderService(adapter),
    o = await s.submit(a, body(), "request-001");
  assert.equal(o.status, "delivery_unknown");
  assert(!JSON.stringify(s.audit).includes("synthetic note"));
  assert(
    s.audit.every(
      (e) => Object.keys(e).sort().join(",") === "action,at,orderId,restaurant",
    ),
  );
});
test("HTTP boundary: loopback host, origin, session, JSON/body limits, CSP and no external connection", async (t) => {
  const { server } = createDemoServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => new Promise((r) => server.close(r)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const root = await fetch(origin),
    cookie = root.headers.get("set-cookie").split(";")[0];
  assert(
    root.headers.get("content-security-policy").includes("connect-src 'self'"),
  );
  assert.equal((await fetch(origin + "/api/catalog")).status, 401);
  const post = (data, headers = {}) =>
    fetch(origin + "/api/orders", {
      method: "POST",
      headers: {
        cookie,
        Origin: origin,
        "Content-Type": "application/json",
        "Idempotency-Key": "request-001",
        ...headers,
      },
      body: JSON.stringify(data),
    });
  assert.equal(
    (await post(body(), { Origin: "https://foreign.invalid" })).status,
    403,
  );
  const wrongHost = await new Promise((resolve, reject) => {
    const q = http.request(
      origin,
      { headers: { Host: "foreign.invalid" } },
      (r) => {
        r.resume();
        resolve(r.statusCode);
      },
    );
    q.on("error", reject);
    q.end();
  });
  assert.equal(wrongHost, 403);
  assert.equal(
    (await post(body(), { "Content-Type": "text/plain" })).status,
    403,
  );
  assert.equal((await post({ notes: "x".repeat(9000) })).status, 413);
  const ok = await post(body());
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).status, "sent_to_mock_restaurant");
});
