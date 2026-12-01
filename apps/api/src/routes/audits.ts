import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { auditsUsed, getAccount } from "../lib/account.js";
import { pool } from "../lib/db.js";
import { SearchQuery, searchIds } from "../lib/search.js";
import { auditMany } from "../jobs/pagespeed.js";
import { userId } from "../server-helpers.js";

/** Audits run in the API process right away; the PageSpeed timer picks up anything left over. */
const running = new Set<string>();

/**
 * "Run website audits": score the websites in the current results with Google PageSpeed.
 * Only leads with their own website (not just a social page) are checked, and sites
 * audited in the last 90 days are skipped, so nothing is paid for twice.
 */
export async function auditRoutes(app: FastifyInstance) {
  app.post("/v1/audits", async (req, reply) => {
    const uid = userId(req);
    if (!uid) return reply.code(401).send({ error: "sign_in_required" });
    const body = z.object({
      ids: z.array(z.string().max(40)).max(5000).optional(),
      query: z.record(z.string(), z.string()).optional(),
      limit: z.number().int().min(1).max(5000).optional().default(500),
      preview: z.boolean().optional(),
    }).safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "bad_request" });

    const acct = await getAccount(uid);
    if (!acct) return reply.code(401).send({ error: "sign_in_required" });
    const left = Math.max(0, acct.plan.audits - await auditsUsed(uid));

    let ids = body.data.ids ?? [];
    if (!ids.length && body.data.query) {
      const q = SearchQuery.safeParse(body.data.query);
      if (!q.success) return reply.code(400).send({ error: "bad_query" });
      if (acct.plan.oneCountry) {
        if (!acct.homeCountry) return reply.code(409).send({ error: "choose_country" });
        q.data.country = [acct.homeCountry];
      }
      // only leads with an own website that still need a check
      ids = await searchIds({ ...q.data, real_website: true }, Math.min(body.data.limit * 3, 15000));
    }
    if (!ids.length) return reply.code(400).send({ error: "nothing_to_audit" });

    const { rows } = await pool.query<{ id: string; url: string }>(
      `SELECT id, websites[1] AS url FROM places
       WHERE id = ANY($1) AND domain IS NOT NULL AND cardinality(websites) > 0
         AND (pagespeed_checked_at IS NULL OR pagespeed_checked_at < now() - interval '90 days')
         AND ($2::text IS NULL OR country = $2)`,
      [ids, acct.plan.oneCountry ? acct.homeCountry : null]);
    const order = new Map(ids.map((id, i) => [id, i]));
    const todo = rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)).slice(0, body.data.limit);
    const alreadyAudited = ids.length - rows.length;

    if (body.data.preview) return { toAudit: Math.min(todo.length, left), alreadyAudited, left, allowance: acct.plan.audits };
    if (left === 0) {
      return reply.code(402).send({ error: "no_audits_left", message: "You've used this month's website audits.", left });
    }
    const jobs = todo.slice(0, left);
    if (!jobs.length) return { batch: null, queued: 0, alreadyAudited, left };

    const batch = `aud_${randomBytes(8).toString("hex")}`;
    await pool.query(
      "INSERT INTO audit_requests (user_id, batch, place_id) SELECT $1, $2, unnest($3::text[])",
      [uid, batch, jobs.map((j) => j.id)]);
    running.add(batch);
    void auditMany(jobs).catch((e) => req.log.error(e)).finally(() => running.delete(batch));
    return { batch, queued: jobs.length, alreadyAudited, left: left - jobs.length };
  });

  /** Progress of one batch: how many are done, how many scored, how many scored under 50. */
  app.get<{ Params: { batch: string } }>("/v1/audits/:batch", async (req, reply) => {
    const uid = userId(req);
    if (!uid) return reply.code(401).send({ error: "sign_in_required" });
    const { rows: [r] } = await pool.query<Record<string, number>>(
      `SELECT count(*)::int AS total, count(r.done_at)::int AS done,
              count(*) FILTER (WHERE r.done_at IS NOT NULL AND p.pagespeed_mobile IS NOT NULL)::int AS scored,
              count(*) FILTER (WHERE r.done_at IS NOT NULL AND p.pagespeed_mobile < 50)::int AS under50
       FROM audit_requests r LEFT JOIN places p ON p.id = r.place_id
       WHERE r.batch = $1 AND r.user_id = $2`, [req.params.batch, uid]);
    if (!r.total) return reply.code(404).send({ error: "not_found" });
    return { batch: req.params.batch, ...r, finished: r.done >= r.total };
  });
}
