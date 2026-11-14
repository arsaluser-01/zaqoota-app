import http from "node:http";
import fs from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { OrderService, OrderError, catalog } from "./service.mjs";
export function createDemoServer() {
  const service = new OrderService(),
    sessions = new Map();
  const server = http.createServer(async (req, res) => {
    const origin = `http://127.0.0.1:${server.address().port}`;
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    const json = (status, data) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    try {
      if (req.headers.host !== new URL(origin).host)
        return json(403, { error: "loopback_host_only" });
      const path = new URL(req.url, origin).pathname;
      if (
        req.method === "GET" &&
        ["/", "/client.mjs", "/style.css"].includes(path)
      ) {
        if (path === "/") {
          const token = randomBytes(32).toString("hex");
          if (sessions.size >= 100) sessions.clear();
          sessions.set(token, {
            restaurant: "demo-a",
            visitor: randomBytes(16).toString("hex"),
          });
          res.setHeader(
            "Set-Cookie",
            `demo_session=${token}; HttpOnly; SameSite=Strict; Path=/`,
          );
        }
        res.writeHead(200, {
          "Content-Type":
            path === "/"
              ? "text/html"
              : path.endsWith(".css")
                ? "text/css"
                : "text/javascript",
        });
        return res.end(
          await fs.readFile(
            new URL(
              path === "/" ? "./index.html" : "." + path,
              import.meta.url,
            ),
          ),
        );
      }
      const token = req.headers.cookie?.match(
          /(?:^|;\s*)demo_session=([a-f0-9]{64})(?:;|$)/,
        )?.[1],
        ctx = sessions.get(token);
      if (!ctx) return json(401, { error: "demo_session_required" });
      if (req.method === "GET" && path === "/api/catalog")
        return json(200, catalog);
      if (req.method === "GET" && /^\/api\/orders\/[a-f0-9-]+$/.test(path))
        return json(
          200,
          service.view(service.get(ctx, path.split("/").at(-1))),
        );
      if (req.method !== "POST") return json(404, { error: "not_found" });
      if (
        req.headers.origin !== origin ||
        !req.headers["content-type"]?.startsWith("application/json")
      )
        return json(403, { error: "same_origin_json_only" });
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (Buffer.byteLength(raw) > 8192)
          return json(413, { error: "request_too_large" });
      }
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return json(400, { error: "invalid_json" });
      }
      if (path === "/api/orders")
        return json(
          200,
          await service.submit(ctx, body, req.headers["idempotency-key"]),
        );
      const match = path.match(
        /^\/api\/orders\/([a-f0-9-]+)\/(reconcile|retry|accept-mock)$/,
      );
      if (!match) return json(404, { error: "not_found" });
      const [, id, action] = match;
      return json(
        200,
        await {
          reconcile: () => service.reconcile(ctx, id),
          retry: () => service.retry(ctx, id),
          "accept-mock": () => service.acceptMock(ctx, id),
        }[action](),
      );
    } catch (error) {
      json(error instanceof OrderError ? error.status : 500, {
        error: error instanceof OrderError ? error.code : "demo_internal_error",
      });
    }
  });
  return { server, service };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server } = createDemoServer();
  server.listen(4178, "127.0.0.1", () =>
    console.log(
      "Synthetic local prototype: http://127.0.0.1:4178 — no external receiver; memory resets on restart.",
    ),
  );
}
