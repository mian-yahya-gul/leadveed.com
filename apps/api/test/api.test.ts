/**
 * Integration tests against a real Postgres with the schema applied and some
 * places loaded (run the pipeline first). Skipped unless TEST_DATABASE_URL is set.
 *   TEST_DATABASE_URL=postgresql://leadveed:devpass@localhost/leadveed npm test
 */
import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const DB = process.env.TEST_DATABASE_URL;
const d = DB ? describe : describe.skip;

d("api", async () => {
  process.env.DATABASE_URL = DB;
  process.env.INTERNAL_API_KEY = "test-key";
  process.env.PADDLE_WEBHOOK_SECRET = "whsec";
  process.env.PADDLE_PRICE_PRO = "pri_test_pro";
  process.env.PADDLE_PRICE_PRO_YEARLY = "pri_test_pro_year";
  process.env.PADDLE_PRICE_LIFETIME = "pri_test_life";
  process.env.WHOP_WEBHOOK_SECRET = "ws_test_secret";
  process.env.WHOP_PLAN_PRO = "plan_pro";
  process.env.WHOP_PLAN_PRO_YEARLY = "plan_pro_y";
  process.env.WHOP_PLAN_AGENCY = "plan_agency";
  process.env.WHOP_PLAN_LIFETIME = "plan_life";
  const { buildApp } = await import("../src/app.js");
  const { pool } = await import("../src/lib/db.js");
  const app = await buildApp({ logger: false });
  const H = { authorization: "Bearer test-key" };
  let user: { id: string };
  let someId: string;

  beforeAll(async () => {
    const email = `test+${Date.now()}@example.com`;
    const r = await app.inject({ method: "POST", url: "/internal/auth/createUser", headers: H, payload: { email } });
    user = r.json();
    const { rows } = await pool.query("SELECT id FROM places WHERE cardinality(phones) > 0 AND country = 'PK' ORDER BY quality_score DESC LIMIT 1");
    someId = rows[0].id;
  });
  afterAll(async () => {
    await pool.query("DELETE FROM users WHERE id = $1", [user.id]);
    await app.close();
    await pool.end();
  });

  it("rejects calls without the internal key", async () => {
    const r = await app.inject({ url: "/v1/search" });
    expect(r.statusCode).toBe(401);
  });

  it("new users get 100 free records in every country", async () => {
    const U = { ...H, "x-leadveed-user": user.id };
    const r = await app.inject({ url: "/v1/me", headers: U });
    expect(r.json().user.credits).toBe(100);
    expect(r.json().plan.oneCountry).toBe(false);
    const s = await app.inject({ url: "/v1/search?country=AE&per_page=5", headers: U });
    expect(s.statusCode).toBe(200);
    for (const h of s.json().hits) expect(h.address.country).toBe("AE");
  });

  it("tops free accounts back up once a month", async () => {
    const U = { ...H, "x-leadveed-user": user.id };
    await pool.query("UPDATE users SET credits = 3, credits_reset_at = now() - interval '40 days' WHERE id = $1", [user.id]);
    const r = await app.inject({ url: "/v1/me", headers: U });
    expect(r.json().user.credits).toBe(100);
    const r2 = await app.inject({ url: "/v1/me", headers: U });
    expect(r2.json().user.credits).toBe(100);
  });

  it("searches with filters and masks contact details for anonymous visitors", async () => {
    const r = await app.inject({ url: "/v1/search?country=PK&has_phone=true&per_page=5", headers: H });
    const b = r.json();
    expect(r.statusCode).toBe(200);
    expect(b.found).toBeGreaterThan(0);
    expect(b.hits.length).toBeLessThanOrEqual(5);
    for (const h of b.hits) {
      expect(h.address.country).toBe("PK");
      expect(h.unlocked).toBe(false);
      expect(h.phones[0]).toContain("•");
    }
  });

  it("filters businesses without a website", async () => {
    const r = await app.inject({ url: "/v1/search?country=AE&has_website=false&per_page=10", headers: H });
    for (const h of r.json().hits) expect(h.signals.hasWebsite).toBe(false);
  });

  it("limits anonymous paging", async () => {
    const r = await app.inject({ url: "/v1/search?page=9", headers: H });
    expect(r.statusCode).toBe(401);
  });

  it("unlocks a lead once, charging one credit", async () => {
    const U = { ...H, "x-leadveed-user": user.id };
    const a = await app.inject({ method: "POST", url: "/v1/leads/unlock", headers: U, payload: { ids: [someId] } });
    expect(a.json().charged).toBe(1);
    expect(a.json().leads[0].phones[0]).not.toContain("•");
    const b = await app.inject({ method: "POST", url: "/v1/leads/unlock", headers: U, payload: { ids: [someId] } });
    expect(b.json().charged).toBe(0);
    const lead = await app.inject({ url: `/v1/leads/${someId}`, headers: U });
    expect(lead.json().lead.unlocked).toBe(true);
  });

  it("refuses an export larger than the balance, and allows a partial one", async () => {
    const U = { ...H, "x-leadveed-user": user.id };
    await pool.query("UPDATE users SET credits = 24, credits_reset_at = now() WHERE id = $1", [user.id]);
    const ids = (await pool.query("SELECT id FROM places WHERE id <> $1 AND country = 'PK' LIMIT 40", [someId])).rows.map((r) => r.id);
    const full = await app.inject({ method: "POST", url: "/v1/export", headers: U, payload: { ids } });
    expect(full.statusCode).toBe(402);
    const part = await app.inject({ method: "POST", url: "/v1/export", headers: U, payload: { ids, partial: true } });
    expect(part.statusCode).toBe(200);
    const lines = part.body.trim().split("\r\n");
    expect(lines[0]).toContain("leadveed_id,name");
    expect(lines.length - 1).toBe(24);
    expect(part.headers["x-credits-balance"]).toBe("0");
  });

  it("starts a plan and refills credits from Paddle webhooks", async () => {
    const send = (body: object) => {
      const payload = JSON.stringify(body);
      const ts = Math.floor(Date.now() / 1000);
      const h1 = createHmac("sha256", "whsec").update(`${ts}:${payload}`).digest("hex");
      return app.inject({ method: "POST", url: "/webhooks/paddle", payload,
        headers: { "content-type": "application/json", "paddle-signature": `ts=${ts};h1=${h1}` } });
    };
    const sub = `sub_${Date.now()}`;
    const me0 = await app.inject({ url: "/v1/me", headers: { ...H, "x-leadveed-user": user.id } });
    const start: number = me0.json().user.credits;
    const r = await send({ event_id: `evt_${sub}_1`, event_type: "subscription.created",
      data: { id: sub, status: "active", customer_id: "ctm_1", custom_data: { user_id: user.id },
        items: [{ price: { id: "pri_test_pro" } }] } });
    expect(r.statusCode).toBe(200);
    const me = await app.inject({ url: "/v1/me", headers: { ...H, "x-leadveed-user": user.id } });
    expect(me.json().user.plan).toBe("pro");
    expect(me.json().user.credits).toBe(start + 10000);

    // the same event again is ignored
    expect((await send({ event_id: `evt_${sub}_1`, event_type: "subscription.created",
      data: { id: sub, status: "active", custom_data: { user_id: user.id }, items: [{ price: { id: "pri_test_pro" } }] } })).json().duplicate).toBe(true);

    // renewal: unused credits roll over, capped at 2x the allowance
    await pool.query("UPDATE users SET credits = 15000 WHERE id = $1", [user.id]);
    await send({ event_id: `evt_${sub}_2`, event_type: "transaction.completed",
      data: { id: "txn_1", origin: "subscription_recurring", subscription_id: sub } });
    const me2 = await app.inject({ url: "/v1/me", headers: { ...H, "x-leadveed-user": user.id } });
    expect(me2.json().user.credits).toBe(20000);

    // cancellation at period end drops to free
    await send({ event_id: `evt_${sub}_3`, event_type: "subscription.canceled",
      data: { id: sub, status: "canceled", items: [{ price: { id: "pri_test_pro" } }] } });
    const me3 = await app.inject({ url: "/v1/me", headers: { ...H, "x-leadveed-user": user.id } });
    expect(me3.json().user.plan).toBe("free");

    // yearly Pro: the yearly renewal doesn't refill; the API tops it up monthly instead
    const ysub = `${sub}_y`;
    await send({ event_id: `evt_${ysub}_1`, event_type: "subscription.created",
      data: { id: ysub, status: "active", custom_data: { user_id: user.id },
        items: [{ price: { id: "pri_test_pro_year", billing_cycle: { interval: "year", frequency: 1 } } }] } });
    await pool.query("UPDATE users SET credits = 100, credits_reset_at = now() WHERE id = $1", [user.id]);
    await send({ event_id: `evt_${ysub}_2`, event_type: "transaction.completed",
      data: { id: "txn_y", origin: "subscription_recurring", subscription_id: ysub } });
    const y1 = await app.inject({ url: "/v1/me", headers: { ...H, "x-leadveed-user": user.id } });
    expect(y1.json().user.plan).toBe("pro");
    expect(y1.json().user.credits).toBe(100);
    await pool.query("UPDATE users SET credits_reset_at = now() - interval '40 days' WHERE id = $1", [user.id]);
    const y2 = await app.inject({ url: "/v1/me", headers: { ...H, "x-leadveed-user": user.id } });
    expect(y2.json().user.credits).toBe(10100);
    await send({ event_id: `evt_${ysub}_3`, event_type: "subscription.canceled",
      data: { id: ysub, status: "canceled", items: [{ price: { id: "pri_test_pro_year" } }] } });

    // Lifetime: a one-time purchase, counted against the 200 spots, kept when an old subscription ends
    const before = (await app.inject({ url: "/v1/lifetime", headers: H })).json();
    await pool.query("UPDATE users SET credits = 20, plan = 'free' WHERE id = $1", [user.id]);
    await send({ event_id: `evt_${sub}_life`, event_type: "transaction.completed",
      data: { id: "txn_life", origin: "web", subscription_id: null, customer_id: "ctm_1",
        custom_data: { user_id: user.id }, items: [{ price: { id: "pri_test_life" } }] } });
    const l1 = await app.inject({ url: "/v1/me", headers: { ...H, "x-leadveed-user": user.id } });
    expect(l1.json().user.plan).toBe("lifetime");
    expect(l1.json().user.credits).toBe(10000);
    const after = (await app.inject({ url: "/v1/lifetime", headers: H })).json();
    expect(after.sold).toBe(before.sold + 1);
    expect(after.left).toBe(Math.max(0, 200 - after.sold));
    await send({ event_id: `evt_${sub}_4`, event_type: "subscription.canceled",
      data: { id: sub, status: "canceled", custom_data: { user_id: user.id }, items: [{ price: { id: "pri_test_pro" } }] } });
    const l2 = await app.inject({ url: "/v1/me", headers: { ...H, "x-leadveed-user": user.id } });
    expect(l2.json().user.plan).toBe("lifetime");
    await pool.query("UPDATE users SET credits_reset_at = now() - interval '40 days', credits = 9000 WHERE id = $1", [user.id]);
    const l3 = await app.inject({ url: "/v1/me", headers: { ...H, "x-leadveed-user": user.id } });
    expect(l3.json().user.credits).toBe(19000);
    await pool.query("UPDATE users SET plan = 'free' WHERE id = $1", [user.id]);

    const bad = await app.inject({ method: "POST", url: "/webhooks/paddle", payload: "{}",
      headers: { "content-type": "application/json", "paddle-signature": "ts=1;h1=nope" } });
    expect(bad.statusCode).toBe(401);
  });

  it("starts, renews, ends and sells Lifetime from Whop webhooks", async () => {
    let n = 0;
    const send = (type: string, data: object, secret = "ws_test_secret") => {
      const payload = JSON.stringify({ id: `evt_${Date.now()}_${n}`, type, data });
      const id = `msg_${Date.now()}_${n++}`;
      const ts = String(Math.floor(Date.now() / 1000));
      const sig = createHmac("sha256", secret).update(`${id}.${ts}.${payload}`).digest("base64");
      return app.inject({ method: "POST", url: "/webhooks/whop", payload,
        headers: { "content-type": "application/json", "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": `v1,${sig}` } });
    };
    const me = async () => (await app.inject({ url: "/v1/me", headers: { ...H, "x-leadveed-user": user.id } })).json().user;
    await pool.query("UPDATE users SET plan = 'free', credits = 50, billing_subscription_id = NULL WHERE id = $1", [user.id]);
    const mem = `mem_${Date.now()}`;

    const act = await send("membership.activated", { id: mem, status: "active", plan: { id: "plan_pro" }, metadata: { user_id: user.id, checkout: "pro" } });
    expect(act.statusCode).toBe(200);
    expect((await send("payment.succeeded", { id: "pay_1", plan: { id: "plan_pro" }, membership: { id: mem }, metadata: { user_id: user.id, checkout: "pro" } })).statusCode).toBe(200);
    let u = await me();
    expect(u.plan).toBe("pro");
    expect(u.credits).toBe(10000);

    // renewal: rolls over, capped at 2x
    await pool.query("UPDATE users SET credits = 15000 WHERE id = $1", [user.id]);
    await send("payment.succeeded", { id: "pay_2", plan: { id: "plan_pro" }, membership: { id: mem } });
    expect((await me()).credits).toBe(20000);

    // cancel at period end shows as cancelling, then ends
    await send("membership.updated", { id: mem, status: "active", cancel_at_period_end: true, plan: { id: "plan_pro" } });
    expect((await me()).plan).toBe("pro");
    await send("membership.updated", { id: mem, status: "canceled", valid: false, plan: { id: "plan_pro" } });
    expect((await me()).plan).toBe("free");

    // Lifetime one-time purchase, then a refund gives the spot back
    await pool.query("UPDATE users SET credits = 20 WHERE id = $1", [user.id]);
    await send("payment.succeeded", { id: "pay_life", plan: { id: "plan_life" }, metadata: { user_id: user.id, checkout: "lifetime" } });
    u = await me();
    expect(u.plan).toBe("lifetime");
    expect(u.credits).toBe(10000);
    await send("refund.created", { id: "rf_1", payment: { id: "pay_life", plan: { id: "plan_life" }, metadata: { user_id: user.id, checkout: "lifetime" } } });
    expect((await me()).plan).toBe("free");

    // bad signature and checkout without keys
    expect((await send("payment.succeeded", {}, "ws_wrong")).statusCode).toBe(401);
    const co = await app.inject({ method: "POST", url: "/v1/billing/checkout", headers: { ...H, "x-leadveed-user": user.id }, payload: { plan: "pro" } });
    expect(co.statusCode).toBe(503);
  });

  it("filters on own website, confidence and audit state, and summarises the results", async () => {
    const r = await app.inject({ url: "/v1/search?country=PK&real_website=true&min_confidence=0.8&audited=false&per_page=20", headers: H });
    const b = r.json();
    expect(r.statusCode).toBe(200);
    expect(b.summary.matching).toBe(b.found);
    expect(b.summary.realWebsite).toBe(b.found);
    expect(b.summary.cities).toBeGreaterThan(0);
    for (const h of b.hits) {
      expect(h.signals.hasRealWebsite).toBe(true);
      expect(h.confidence).toBeGreaterThanOrEqual(0.8);
    }
    const social = await app.inject({ url: "/v1/search?country=PK&has_website=true&real_website=false&per_page=10", headers: H });
    for (const h of social.json().hits) { expect(h.signals.hasWebsite).toBe(true); expect(h.signals.hasRealWebsite).toBe(false); }
  });

  it("exports Excel files and shareable pages, white-labelled on paid plans", async () => {
    const U = { ...H, "x-leadveed-user": user.id };
    await pool.query("UPDATE users SET credits = 50, plan = 'free', credits_reset_at = now() WHERE id = $1", [user.id]);
    const ids = (await pool.query("SELECT id FROM places WHERE country = 'PK' AND cardinality(phones) > 0 LIMIT 3")).rows.map((r) => r.id);
    const x = await app.inject({ method: "POST", url: "/v1/export", headers: U, payload: { ids, format: "xlsx" } });
    expect(x.statusCode).toBe(200);
    expect(x.headers["content-type"]).toContain("spreadsheetml");
    expect(x.rawPayload.subarray(0, 4).toString("binary")).toBe("PK\x03\x04");

    const b = await app.inject({ method: "PUT", url: "/v1/me/brand", headers: U, payload: { name: "Acme Growth <Agency>", website: "acme.example", color: "#112233" } });
    expect(b.json().brand.name).toBe("Acme Growth <Agency>");
    const free = await app.inject({ method: "POST", url: "/v1/export", headers: U, payload: { ids, format: "html", title: "Dentists in Lahore" } });
    expect(free.headers["content-type"]).toContain("text/html");
    expect(free.body).toContain("Dentists in Lahore");
    expect(free.body).not.toContain("Prepared by");
    await pool.query("UPDATE users SET plan = 'pro' WHERE id = $1", [user.id]);
    const pro = await app.inject({ method: "POST", url: "/v1/export", headers: U, payload: { ids, format: "html" } });
    expect(pro.body).toContain("Prepared by");
    expect(pro.body).toContain("Acme Growth &lt;Agency&gt;");
    expect(pro.body).not.toContain("<Agency>");
    expect(Number(pro.headers["x-credits-charged"])).toBe(0);   // already unlocked by the Excel export
    await pool.query("UPDATE users SET plan = 'free' WHERE id = $1", [user.id]);
  });

  it("previews website audits within the monthly allowance", async () => {
    const U = { ...H, "x-leadveed-user": user.id };
    const r = await app.inject({ method: "POST", url: "/v1/audits", headers: U, payload: { query: { country: "AE" }, limit: 50, preview: true } });
    expect(r.statusCode).toBe(200);
    expect(r.json().allowance).toBe(100);
    expect(r.json().toAudit).toBeLessThanOrEqual(50);
  });

  it("serves the API and MCP with a personal key, and nothing else", async () => {
    const U = { ...H, "x-leadveed-user": user.id };
    const k = await app.inject({ method: "POST", url: "/v1/me/keys", headers: U, payload: { name: "Claude" } });
    const key: string = k.json().key;
    expect(key.startsWith("lvk_")).toBe(true);
    const K = { authorization: `Bearer ${key}`, "x-leadveed-user": "usr_someoneelse123" };

    const me = await app.inject({ url: "/v1/me", headers: K });
    expect(me.json().user.id).toBe(user.id);      // the key decides who you are, not the header
    expect((await app.inject({ url: "/v1/me/keys", headers: K })).statusCode).toBe(403);
    expect((await app.inject({ url: "/v1/me", headers: { authorization: "Bearer lvk_nope" } })).statusCode).toBe(401);

    const rpc = (body: object) => app.inject({ method: "POST", url: "/mcp", headers: { ...K, "content-type": "application/json" }, payload: body });
    const init = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } });
    expect(init.json().result.serverInfo.name).toBe("leadveed");
    expect((await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).statusCode).toBe(202);
    const tools = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    expect(tools.json().result.tools.map((t: { name: string }) => t.name)).toContain("search_leads");
    const call = await rpc({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "search_leads", arguments: { per_page: 3 } } });
    const out = JSON.parse(call.json().result.content[0].text);
    expect(out.leads.length).toBeGreaterThan(0);
    const acct = await rpc({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "account", arguments: {} } });
    expect(JSON.parse(acct.json().result.content[0].text).country).toBe("all");     // free plan: every country

    await app.inject({ method: "DELETE", url: `/v1/me/keys/${k.json().id}`, headers: U });
    expect((await app.inject({ url: "/v1/me", headers: K })).statusCode).toBe(401);
  });

  it("removes a listing after the email link is confirmed and suppresses it", async () => {
    const { rows: [p] } = await pool.query("SELECT id FROM places ORDER BY quality_score ASC LIMIT 1");
    const r = await app.inject({ method: "POST", url: "/v1/removal", headers: H,
      payload: { email: "owner@example.com", placeUrl: `https://leadveed.com/lead/${p.id}` } });
    expect(r.statusCode).toBe(200);
    const { rows: [req] } = await pool.query("SELECT token FROM removal_requests WHERE place_id = $1", [p.id]);
    const c = await app.inject({ method: "POST", url: "/v1/removal/confirm", headers: H, payload: { token: req.token } });
    expect(c.json().status).toBe("removed");
    expect((await pool.query("SELECT 1 FROM places WHERE id = $1", [p.id])).rowCount).toBe(0);
    expect((await pool.query("SELECT 1 FROM suppressions WHERE place_id = $1", [p.id])).rowCount).toBe(1);
  });

  it("returns stats and suggestions", async () => {
    const s = await app.inject({ url: "/v1/stats", headers: H });
    expect(s.json().leads).toBeGreaterThan(1000);
    const c = await app.inject({ url: "/v1/suggest?field=city&q=lah", headers: H });
    expect(c.json().items[0].value).toBe("Lahore");
    const k = await app.inject({ url: "/v1/categories?country=pk", headers: H });
    expect(k.json().country).toBe("PK");
    expect(Object.values(k.json().counts as Record<string, number>).some((n) => n > 0)).toBe(true);
  });
});
