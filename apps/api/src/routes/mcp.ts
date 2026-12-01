import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { config } from "../config.js";
import { userId } from "../server-helpers.js";

/**
 * MCP endpoint (Streamable HTTP, JSON responses, stateless): lets Claude, Cursor and other
 * MCP clients search and export a user's leads with their API key:
 *   URL:    https://api.leadveed.com/mcp
 *   Header: Authorization: Bearer lvk_...
 * Every tool calls the same REST routes the website uses, so plan limits, credits and the
 * free plan's one-country rule apply exactly as they do on the site.
 */

const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

const filterProps = {
  q: { type: "string", description: "Keyword: business name or type, e.g. 'dentist'" },
  country: { type: "string", description: "ISO country code(s), comma separated, e.g. 'PK' or 'AE,SA'" },
  city: { type: "string", description: "City name(s), comma separated" },
  category: { type: "string", description: "Category key(s), e.g. 'dentist'. Use suggest to find keys." },
  has_phone: { type: "boolean" },
  has_email: { type: "boolean" },
  has_website: { type: "boolean", description: "Any website, including a Facebook or Instagram page" },
  real_website: { type: "boolean", description: "true = own domain only (no social-only pages); false = no own website" },
  audited: { type: "boolean", description: "Website audit done (true) or not yet (false)" },
  pagespeed_max: { type: "integer", minimum: 0, maximum: 100, description: "Website speed score at most this, e.g. 49 for slow sites" },
  min_quality: { type: "integer", minimum: 0, maximum: 100 },
  min_confidence: { type: "number", minimum: 0, maximum: 1, description: "Source confidence, e.g. 0.7" },
  new_days: { type: "integer", minimum: 1, description: "Only businesses first seen in the last N days" },
};

const TOOLS = [
  {
    name: "search_leads",
    description: "Search LeadVeed's business leads with filters. Contact details are masked until unlocked; use unlock_leads to reveal them (1 credit per new lead). Returns a summary of the whole result set and one page of leads.",
    inputSchema: {
      type: "object",
      properties: {
        ...filterProps,
        sort: { type: "string", enum: ["relevance", "quality", "newest", "name"] },
        page: { type: "integer", minimum: 1 },
        per_page: { type: "integer", minimum: 1, maximum: 50 },
      },
    },
  },
  {
    name: "get_lead",
    description: "Full details of one lead by id, including the quality breakdown and website audit.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "unlock_leads",
    description: "Reveal phone, email and website for up to 100 leads. Costs 1 credit per lead not unlocked before; re-unlocking is free.",
    inputSchema: { type: "object", properties: { ids: { type: "array", items: { type: "string" }, maxItems: 100 } }, required: ["ids"] },
  },
  {
    name: "export_leads",
    description: "Export the top results of a search as CSV text (up to 1,000 rows). Uses 1 credit per lead not unlocked before. Set preview=true to see the cost first.",
    inputSchema: {
      type: "object",
      properties: {
        filters: { type: "object", properties: filterProps, description: "Same filters as search_leads" },
        limit: { type: "integer", minimum: 1, maximum: 1000 },
        preview: { type: "boolean" },
      },
      required: ["filters"],
    },
  },
  {
    name: "run_website_audits",
    description: "Score the websites in a search's results with Google PageSpeed (mobile). Uses the monthly audit allowance. Returns a batch id; check it with audit_status. Low scores (under 50) are strong leads for web and SEO work.",
    inputSchema: {
      type: "object",
      properties: {
        filters: { type: "object", properties: filterProps },
        limit: { type: "integer", minimum: 1, maximum: 5000, description: "Default 500" },
      },
      required: ["filters"],
    },
  },
  {
    name: "audit_status",
    description: "Progress of a website audit batch: done, scored, and how many scored under 50.",
    inputSchema: { type: "object", properties: { batch: { type: "string" } }, required: ["batch"] },
  },
  {
    name: "suggest",
    description: "Find city names or category keys to use as filters.",
    inputSchema: {
      type: "object",
      properties: {
        field: { type: "string", enum: ["city", "category"] },
        q: { type: "string" },
        country: { type: "string" },
      },
      required: ["field"],
    },
  },
  {
    name: "account",
    description: "Your plan, records left this month, website audits left, and your country if you're on the free plan.",
    inputSchema: { type: "object", properties: {} },
  },
];

type Json = Record<string, unknown>;

function toQuery(args: Json): Record<string, string> {
  const o: Record<string, string> = {};
  for (const [k, v] of Object.entries(args ?? {})) {
    if (v === undefined || v === null || v === "") continue;
    o[k] = Array.isArray(v) ? v.join(",") : String(v);
  }
  return o;
}

/** Keep tool output small: models read it. */
function compact(l: any) {
  return {
    id: l.id, name: l.name, category: l.categoryLabel, city: l.address?.city, country: l.address?.country,
    street: l.address?.street, phone: l.phones?.[0] ?? null, email: l.emails?.[0] ?? null, website: l.websites?.[0] ?? null,
    own_domain: l.signals?.hasRealWebsite ?? null, quality: l.quality?.score, confidence: l.confidence,
    pagespeed_mobile: l.pagespeed?.mobile ?? null, unlocked: l.unlocked,
  };
}

export async function mcpRoutes(app: FastifyInstance) {
  async function call(req: FastifyRequest, method: "GET" | "POST", url: string, payload?: unknown) {
    const r = await app.inject({
      method, url, payload: payload as any,
      headers: { authorization: `Bearer ${config.internalKey}`, "x-leadveed-user": userId(req) ?? "" },
    });
    let body: any = r.body;
    if ((r.headers["content-type"] ?? "").toString().includes("json")) body = r.json();
    return { status: r.statusCode, body, headers: r.headers };
  }

  async function runTool(req: FastifyRequest, name: string, args: Json): Promise<{ text: string; isError?: boolean }> {
    const fail = (r: { status: number; body: any }) =>
      ({ text: JSON.stringify({ error: r.body?.error ?? `http_${r.status}`, ...(typeof r.body === "object" ? r.body : {}) }), isError: true });
    switch (name) {
      case "search_leads": {
        const q = toQuery({ per_page: 20, ...args });
        if (Number(q.per_page) > 50) q.per_page = "50";
        const r = await call(req, "GET", `/v1/search?${new URLSearchParams(q)}`);
        if (r.status !== 200) return fail(r);
        return { text: JSON.stringify({ found: r.body.found, page: r.body.page, summary: r.body.summary, leads: r.body.hits.map(compact) }) };
      }
      case "get_lead": {
        const r = await call(req, "GET", `/v1/leads/${encodeURIComponent(String(args.id ?? ""))}`);
        if (r.status !== 200) return fail(r);
        const l = r.body.lead;
        return { text: JSON.stringify({ ...compact(l), phones: l.phones, emails: l.emails, websites: l.websites, socials: l.socials,
          address: l.address, location: l.location, opening_hours: l.openingHours, quality: l.quality, pagespeed: l.pagespeed,
          sources: l.sources, first_seen: l.firstSeen }) };
      }
      case "unlock_leads": {
        const r = await call(req, "POST", "/v1/leads/unlock", { ids: (args.ids as string[] ?? []).slice(0, 100) });
        if (r.status !== 200) return fail(r);
        return { text: JSON.stringify({ charged: r.body.charged, balance: r.body.balance, leads: r.body.leads.map(compact) }) };
      }
      case "export_leads": {
        const limit = Math.min(Number(args.limit ?? 100), 1000);
        const r = await call(req, "POST", "/v1/export",
          { query: toQuery((args.filters as Json) ?? {}), limit, preview: !!args.preview, partial: true });
        if (r.status !== 200) return fail(r);
        if (args.preview) return { text: JSON.stringify(r.body) };
        return { text: `credits_charged=${r.headers["x-credits-charged"]} balance=${r.headers["x-credits-balance"]}\n${String(r.body).replace(/^﻿/, "")}` };
      }
      case "run_website_audits": {
        const r = await call(req, "POST", "/v1/audits", { query: toQuery((args.filters as Json) ?? {}), limit: Number(args.limit ?? 500) });
        if (r.status !== 200) return fail(r);
        return { text: JSON.stringify(r.body) };
      }
      case "audit_status": {
        const r = await call(req, "GET", `/v1/audits/${encodeURIComponent(String(args.batch ?? ""))}`);
        return r.status === 200 ? { text: JSON.stringify(r.body) } : fail(r);
      }
      case "suggest": {
        const r = await call(req, "GET", `/v1/suggest?${new URLSearchParams(toQuery(args))}`);
        return r.status === 200 ? { text: JSON.stringify(r.body.items) } : fail(r);
      }
      case "account": {
        const r = await call(req, "GET", "/v1/me");
        if (r.status !== 200) return fail(r);
        const { user, plan, usage } = r.body;
        return { text: JSON.stringify({ plan: plan.name, records_left: user.credits, monthly_records: plan.credits,
          audits_left: usage.auditsLeft, monthly_audits: plan.audits, country: plan.oneCountry ? user.home_country : "all" }) };
      }
      default:
        return { text: JSON.stringify({ error: "unknown_tool", tool: name }), isError: true };
    }
  }

  async function handle(req: FastifyRequest, msg: any): Promise<object | null> {
    const id = msg?.id;
    const ok = (result: unknown) => ({ jsonrpc: "2.0", id, result });
    const err = (code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
    if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return err(-32600, "Invalid request");
    if (id === undefined || id === null) return null;   // notification: nothing to answer
    switch (msg.method) {
      case "initialize": {
        const asked = msg.params?.protocolVersion;
        return ok({
          protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "leadveed", title: "LeadVeed", version: "1.0.0" },
          instructions: "Search business leads by country, city, category and contact signals; unlock or export contacts (uses credits); audit websites with PageSpeed (uses audits). Run search_leads before spending credits.",
        });
      }
      case "ping": return ok({});
      case "tools/list": return ok({ tools: TOOLS });
      case "tools/call": {
        const name = String(msg.params?.name ?? "");
        if (!TOOLS.some((t) => t.name === name)) return err(-32602, `Unknown tool: ${name}`);
        const r = await runTool(req, name, msg.params?.arguments ?? {});
        return ok({ content: [{ type: "text", text: r.text }], isError: !!r.isError });
      }
      default: return err(-32601, `Method not found: ${msg.method}`);
    }
  }

  app.post("/mcp", async (req: FastifyRequest, reply: FastifyReply) => {
    if (!userId(req)) return reply.code(401).send({ error: "api_key_required" });
    const body = req.body as any;
    if (Array.isArray(body)) {
      const out = (await Promise.all(body.map((m) => handle(req, m)))).filter(Boolean);
      return out.length ? reply.send(out) : reply.code(202).send();
    }
    const out = await handle(req, body);
    return out ? reply.send(out) : reply.code(202).send();
  });

  // Stateless server: no server-sent event stream and no sessions to end.
  app.get("/mcp", async (_req, reply) => reply.code(405).header("Allow", "POST").send({ error: "method_not_allowed" }));
  app.delete("/mcp", async (_req, reply) => reply.code(405).header("Allow", "POST").send({ error: "method_not_allowed" }));
}
