import { createHmac, timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { PoolClient } from "pg";
import { config } from "../config.js";
import { pool, tx } from "../lib/db.js";
import { userId as requestUser } from "../server-helpers.js";
import { CHECKOUT_PLAN, planOf, type CheckoutId, type PlanId } from "../plans.js";
import { lifetimeSales } from "./billing.js";

const MAX_AGE_SECONDS = 5 * 60;
const CHECKOUTS = Object.keys(CHECKOUT_PLAN) as CheckoutId[];

/** Whop plan ids, from WHOP_PLAN_PRO / _PRO_YEARLY / _AGENCY / _LIFETIME. */
export function whopPlanFor(id: CheckoutId): string {
  return process.env[`WHOP_PLAN_${id.toUpperCase()}`] || "";
}

/** Whop plan id -> our checkout id. */
export function checkoutForWhopPlan(planId: string | null | undefined): CheckoutId | null {
  if (!planId) return null;
  return CHECKOUTS.find((c) => whopPlanFor(c) === planId) ?? null;
}

/**
 * Standard Webhooks signature check (what Whop uses): headers webhook-id, webhook-timestamp and
 * webhook-signature ("v1,<base64>" entries, space separated). The signed content is
 * "<id>.<timestamp>.<raw body>", HMAC-SHA256 with the secret. Whop's secret is used as given;
 * a "whsec_" secret is base64 after the prefix, per the spec.
 */
export function verifyStandardWebhook(raw: Buffer, headers: Record<string, unknown>, secret: string,
  now = Math.floor(Date.now() / 1000)): boolean {
  const id = headers["webhook-id"], ts = headers["webhook-timestamp"], sig = headers["webhook-signature"];
  if (!secret || typeof id !== "string" || typeof ts !== "string" || typeof sig !== "string") return false;
  const t = Number(ts);
  if (!Number.isFinite(t) || Math.abs(now - t) > MAX_AGE_SECONDS) return false;
  const key = secret.startsWith("whsec_") ? Buffer.from(secret.slice(6), "base64") : Buffer.from(secret, "utf8");
  const expected = createHmac("sha256", key).update(`${id}.${ts}.`).update(raw).digest();
  return sig.split(" ").some((part) => {
    const [v, b64] = part.split(",", 2);
    if (v !== "v1" || !b64) return false;
    const got = Buffer.from(b64, "base64");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

const idOf = (x: any): string | undefined =>
  typeof x === "string" ? x : typeof x?.id === "string" ? x.id : undefined;
const planIdOf = (d: any): string | undefined =>
  idOf(d?.plan) ?? d?.plan_id ?? idOf(d?.variant) ?? d?.variant_id;
const membershipIdOf = (d: any): string | undefined =>
  idOf(d?.membership) ?? d?.membership_id;

async function grantIn(c: PoolClient, userId: string, delta: number, reason: string, ref: string) {
  await c.query("UPDATE users SET credits = credits + $2, credits_reset_at = now() WHERE id = $1", [userId, delta]);
  await c.query("INSERT INTO credit_ledger (user_id, delta, reason, ref) VALUES ($1, $2, $3, $4)", [userId, delta, reason, ref]);
}

async function findUser(c: PoolClient, meta: any, membershipId: string | undefined) {
  const byMeta: string | undefined = meta?.user_id;
  if (byMeta) {
    const { rows: [u] } = await c.query<{ id: string; plan: PlanId; credits: number; billing_subscription_id: string | null }>(
      "SELECT id, plan, credits, billing_subscription_id FROM users WHERE id = $1 FOR UPDATE", [byMeta]);
    if (u) return u;
  }
  if (!membershipId) return undefined;
  const { rows: [u] } = await c.query<{ id: string; plan: PlanId; credits: number; billing_subscription_id: string | null }>(
    "SELECT id, plan, credits, billing_subscription_id FROM users WHERE billing_subscription_id = $1 FOR UPDATE", [membershipId]);
  return u;
}

/**
 * Whop checkout and webhooks.
 *  - POST /v1/billing/checkout {plan}: the web server asks for a hosted checkout for the signed-in user.
 *    We create a Whop checkout configuration with metadata.user_id, so payments map back to the account.
 *  - POST /webhooks/whop: Whop -> Developer -> Webhooks, URL https://api.leadveed.com/webhooks/whop,
 *    events payment.succeeded, membership.activated, membership.updated, refund.created.
 */
export async function whopRoutes(app: FastifyInstance) {
  // Webhook signatures cover the raw body, so keep it as a Buffer here (this plugin has its own parser scope).
  app.addContentTypeParser("application/json", { parseAs: "buffer" }, (req, body, done) => {
    if (req.url.startsWith("/webhooks/")) return done(null, body);
    try { done(null, JSON.parse(body.toString() || "null")); } catch (e) { done(e as Error); }
  });
  app.post("/v1/billing/checkout", async (req, reply) => {
    const uid = requestUser(req);
    if (!uid) return reply.code(401).send({ error: "sign_in" });
    const plan = String((req.body as any)?.plan ?? "") as CheckoutId;
    if (!CHECKOUTS.includes(plan)) return reply.code(400).send({ error: "bad_plan" });
    const planId = whopPlanFor(plan);
    if (!config.whopApiKey || !planId) return reply.code(503).send({ error: "checkout_off" });
    if (plan === "lifetime" && (await lifetimeSales()).left <= 0) return reply.code(409).send({ error: "sold_out" });

    const common = { account_id: config.whopCompanyId, metadata: { user_id: uid, checkout: plan }, redirect_url: `${config.siteUrl}/dashboard?upgraded=1` };
    const create = (body: Record<string, unknown>) => fetch("https://api.whop.com/api/v1/checkout_configurations", {
      method: "POST",
      headers: { authorization: `Bearer ${config.whopApiKey}`, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    // The API reference names the plan "variant_id"; older guides use "plan_id".
    let res = await create({ ...common, variant_id: planId });
    if (res.status === 400 || res.status === 422) res = await create({ ...common, plan_id: planId });
    const out: any = await res.json().catch(() => null);
    if (!res.ok || !out?.purchase_url) {
      req.log.error({ status: res.status, out }, "whop checkout configuration failed");
      return reply.code(502).send({ error: "checkout_failed" });
    }
    return { url: out.purchase_url as string };
  });

  app.post("/webhooks/whop", async (req, reply) => {
    const raw = req.body as Buffer;
    if (!verifyStandardWebhook(raw, req.headers as Record<string, unknown>, config.whopWebhookSecret)) {
      return reply.code(401).send({ error: "bad_signature" });
    }
    const evt = JSON.parse(raw.toString());
    const type: string = evt.type ?? evt.action ?? "";
    const data = evt.data ?? {};
    const eventId = String(req.headers["webhook-id"] ?? evt.id);
    const fresh = await pool.query(
      "INSERT INTO webhook_events (id, provider, payload) VALUES ($1, 'whop', $2) ON CONFLICT DO NOTHING",
      [eventId, evt]);
    if (!fresh.rowCount) return { ok: true, duplicate: true };

    await tx(async (c) => {
      if (type === "payment.succeeded") {
        const checkout = (data.metadata?.checkout as CheckoutId | undefined) ?? checkoutForWhopPlan(planIdOf(data));
        if (!checkout || !CHECKOUTS.includes(checkout)) return;
        const plan = CHECKOUT_PLAN[checkout];
        const membershipId = membershipIdOf(data);
        const u = await findUser(c, data.metadata, membershipId);
        if (!u) return;
        const allowance = planOf(plan).credits;

        if (plan === "lifetime") {
          if (u.plan === "lifetime") return;
          await c.query("UPDATE users SET plan = 'lifetime', subscription_status = NULL WHERE id = $1", [u.id]);
          const delta = Math.max(0, allowance - u.credits);
          if (delta) await grantIn(c, u.id, delta, "plan_start", String(data.id));
          else await c.query("UPDATE users SET credits_reset_at = now() WHERE id = $1", [u.id]);
          return;
        }

        const interval = checkout === "pro_yearly" ? "year" : "month";
        const renewal = !!membershipId && u.billing_subscription_id === membershipId && u.plan === plan;
        await c.query(
          `UPDATE users SET plan = CASE WHEN plan = 'lifetime' AND $2 = 'pro' THEN plan ELSE $2 END,
             billing_subscription_id = coalesce($3, billing_subscription_id), subscription_status = 'active',
             billing_interval = $4 WHERE id = $1`,
          [u.id, plan, membershipId ?? null, interval]);
        if (renewal) {
          // New billing month: top up; unused credits roll over one month (max 2x). Yearly is topped up monthly elsewhere.
          if (interval === "year") return;
          const target = Math.min(u.credits + allowance, allowance * 2);
          if (target > u.credits) await grantIn(c, u.id, target - u.credits, "plan_refill", String(data.id));
        } else {
          const delta = Math.max(0, allowance - u.credits);
          if (delta) await grantIn(c, u.id, delta, "plan_start", String(data.id));
        }
        return;
      }

      if (type === "membership.activated" || type === "membership.updated" || type === "membership.deactivated") {
        const membershipId = idOf(data);
        const u = await findUser(c, data.metadata, membershipId);
        if (!u || (membershipId && u.billing_subscription_id && u.billing_subscription_id !== membershipId)) return;
        const checkout = (data.metadata?.checkout as CheckoutId | undefined) ?? checkoutForWhopPlan(planIdOf(data));
        if (checkout === "lifetime") return;
        const status: string = String(data.status ?? "");
        const ended = type === "membership.deactivated" || data.valid === false
          || ["canceled", "cancelled", "completed", "expired", "unresolved"].includes(status);
        if (ended) {
          await c.query(
            "UPDATE users SET plan = CASE WHEN plan = 'lifetime' THEN plan ELSE 'free' END, subscription_status = $2 WHERE id = $1",
            [u.id, status || "canceled"]);
          return;
        }
        const shown = data.cancel_at_period_end ? "cancelling" : status || "active";
        await c.query(
          "UPDATE users SET billing_subscription_id = coalesce($2, billing_subscription_id), subscription_status = $3 WHERE id = $1",
          [u.id, membershipId ?? null, shown]);
        return;
      }

      if (type === "refund.created") {
        // A refunded Lifetime purchase gives the spot back; subscription refunds end through membership events.
        const payment = data.payment ?? data;
        const checkout = (payment.metadata?.checkout as CheckoutId | undefined) ?? checkoutForWhopPlan(planIdOf(payment));
        if (checkout !== "lifetime") return;
        const u = await findUser(c, payment.metadata, undefined);
        if (u?.plan === "lifetime") await c.query("UPDATE users SET plan = 'free', subscription_status = 'refunded' WHERE id = $1", [u.id]);
      }
    });
    return { ok: true };
  });
}
