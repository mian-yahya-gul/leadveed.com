import rateLimit from "@fastify/rate-limit";
import Fastify from "fastify";
import { timingSafeEqual } from "node:crypto";
import { config } from "./config.js";
import { pool } from "./lib/db.js";
import { accountRoutes, hashKey } from "./routes/account.js";
import { auditRoutes } from "./routes/audits.js";
import { mcpRoutes } from "./routes/mcp.js";
import { authRoutes } from "./routes/auth.js";
import { billingRoutes } from "./routes/billing.js";
import { whopRoutes } from "./routes/whop.js";
import { leadRoutes } from "./routes/leads.js";
import { removalRoutes } from "./routes/removal.js";

/** What a personal API key may call (REST API and MCP). Everything else needs the web server's internal key. */
const KEY_ROUTES: Array<[string, RegExp]> = [
  ["GET", /^\/v1\/search$/], ["GET", /^\/v1\/leads\/[^/]+$/], ["POST", /^\/v1\/leads\/unlock$/],
  ["POST", /^\/v1\/export$/], ["GET", /^\/v1\/stats$/], ["GET", /^\/v1\/suggest$/], ["GET", /^\/v1\/me$/],
  ["POST", /^\/v1\/audits$/], ["GET", /^\/v1\/audits\/[^/]+$/], ["POST", /^\/mcp$/], ["GET", /^\/mcp$/], ["DELETE", /^\/mcp$/],
];

function safeEq(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function buildApp(opts: { logger?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger ?? true, trustProxy: true, bodyLimit: 2 * 1024 * 1024 });

  await app.register(rateLimit, {
    max: 600, timeWindow: "1 minute",
    // the web server forwards the visitor's IP; rate-limit per user or per visitor, not per Vercel node
    keyGenerator: (req) => {
      const auth = req.headers.authorization ?? "";
      if (auth.startsWith("Bearer lvk_")) return `key:${hashKey(auth.slice(7)).slice(0, 24)}`;
      return (req.headers["x-leadveed-user"] as string) || (req.headers["x-visitor-ip"] as string) || req.ip;
    },
  });

  app.addHook("onRequest", async (req, reply) => {
    if (req.url === "/health" || req.url.startsWith("/webhooks/")) return;
    const auth = req.headers.authorization ?? "";
    if (auth.startsWith("Bearer lvk_")) {
      // A user's own API key. The user id comes from the key, never from the caller's headers.
      delete req.headers["x-leadveed-user"];
      const path = req.url.split("?")[0];
      if (!KEY_ROUTES.some(([m, re]) => m === req.method && re.test(path))) {
        return reply.code(403).send({ error: "not_available_with_api_key" });
      }
      const { rows: [k] } = await pool.query<{ id: number; user_id: string; stale: boolean }>(
        `SELECT id, user_id, last_used_at IS NULL OR last_used_at < now() - interval '5 minutes' AS stale
         FROM api_keys WHERE hash = $1 AND revoked_at IS NULL`, [hashKey(auth.slice(7))]);
      if (!k) return reply.code(401).send({ error: "invalid_api_key" });
      req.headers["x-leadveed-user"] = k.user_id;
      if (k.stale) await pool.query("UPDATE api_keys SET last_used_at = now() WHERE id = $1", [k.id]);
      return;
    }
    if (!safeEq(auth, `Bearer ${config.internalKey}`)) return reply.code(401).send({ error: "unauthorized" });
  });

  app.get("/health", async () => {
    await pool.query("SELECT 1");
    return { ok: true };
  });

  await app.register(billingRoutes);
  await app.register(whopRoutes);
  await app.register(leadRoutes);
  await app.register(accountRoutes);
  await app.register(removalRoutes);
  await app.register(authRoutes);
  await app.register(auditRoutes);
  await app.register(mcpRoutes);
  return app;
}
