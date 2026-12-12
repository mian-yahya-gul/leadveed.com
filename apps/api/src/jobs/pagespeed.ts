/**
 * PageSpeed worker. Scores lead websites with Google's free PageSpeed Insights
 * API (25,000 requests/day per key) and stores the mobile performance score.
 *
 * Run by the leadveed-pagespeed systemd timer every 15 minutes. Each run first
 * finishes audits people asked for (Run website audits), then takes a slice of
 * the daily budget: unscored, highest-quality leads first, and leads someone
 * recently unlocked jump the queue. Scores older than 90 days are redone.
 */
import { config } from "../config.js";
import { pool } from "../lib/db.js";
import { refreshDocs } from "../lib/typesense.js";

const RUNS_PER_DAY = 96;
const CONCURRENCY = 8;

async function score(url: string, strategy: "mobile" | "desktop") {
  const api = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  api.searchParams.set("url", url);
  api.searchParams.set("strategy", strategy);
  api.searchParams.set("category", "performance");
  if (config.pagespeedKey) api.searchParams.set("key", config.pagespeedKey);
  const r = await fetch(api, { signal: AbortSignal.timeout(90_000) });
  if (!r.ok) throw new Error(`PSI ${r.status}`);
  const d = (await r.json()) as any;
  const lh = d.lighthouseResult;
  const audits = lh?.audits ?? {};
  return {
    score: Math.round((lh?.categories?.performance?.score ?? 0) * 100),
    metrics: {
      lcp_ms: audits["largest-contentful-paint"]?.numericValue ?? null,
      cls: audits["cumulative-layout-shift"]?.numericValue ?? null,
      tbt_ms: audits["total-blocking-time"]?.numericValue ?? null,
      fcp_ms: audits["first-contentful-paint"]?.numericValue ?? null,
      https: (lh?.finalUrl ?? url).startsWith("https://"),
      final_url: lh?.finalUrl ?? null,
    },
  };
}

/** Score one lead's website and store the result. Returns the score, or null when the site can't be checked. */
export async function auditLead(id: string, rawUrl: string): Promise<number | null> {
  const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  try {
    const m = await score(url, "mobile");
    await pool.query(
      `UPDATE places SET pagespeed_mobile = $2, pagespeed_metrics = $3, pagespeed_checked_at = now() WHERE id = $1`,
      [id, m.score, JSON.stringify(m.metrics)]);
    return m.score;
  } catch (e) {
    // unreachable sites still get a timestamp so we don't retry them every run
    await pool.query(
      `UPDATE places SET pagespeed_checked_at = now(), pagespeed_metrics = $2 WHERE id = $1`,
      [id, JSON.stringify({ error: String((e as Error).message).slice(0, 200) })]);
    return null;
  } finally {
    await pool.query("UPDATE audit_requests SET done_at = now() WHERE place_id = $1 AND done_at IS NULL", [id]);
    await refreshDocs([id]).catch(() => {});
  }
}

/** Work through a queue of leads with a few requests in flight at once. */
export async function auditMany(jobs: Array<{ id: string; url: string }>, concurrency = CONCURRENCY): Promise<number> {
  let done = 0;
  const queue = [...jobs];
  async function worker() {
    for (let job = queue.shift(); job; job = queue.shift()) {
      if ((await auditLead(job.id, job.url)) !== null) done++;
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return done;
}

/** Audits people asked for that haven't run yet (e.g. the API restarted mid-batch). */
export async function runRequested(limit: number): Promise<number> {
  const { rows } = await pool.query<{ id: string; url: string }>(
    `SELECT DISTINCT ON (r.place_id) r.place_id AS id, p.websites[1] AS url, r.created_at
     FROM audit_requests r JOIN places p ON p.id = r.place_id
     WHERE r.done_at IS NULL AND cardinality(p.websites) > 0
       AND r.created_at < now() - interval '30 minutes'   -- newer ones are still running in the API
     ORDER BY r.place_id, r.created_at LIMIT $1`, [limit]);
  return auditMany(rows);
}

export async function runOnce(limit: number): Promise<number> {
  const requested = await runRequested(limit);
  limit -= requested;
  if (limit <= 0) return requested;
  // Two cheap queries instead of one that sorted every lead with a domain (millions of rows) every
  // 15 minutes: that full scan kept the server's slow disk busy all day.
  // 1. Leads someone unlocked in the last week (a small slice of the unlocks table).
  const recent = await pool.query<{ id: string; url: string }>(
    `SELECT p.id, p.websites[1] AS url FROM places p
     JOIN (SELECT place_id, max(created_at) AS t FROM unlocks WHERE created_at > now() - interval '7 days'
           GROUP BY place_id ORDER BY t DESC LIMIT 1000) u ON u.place_id = p.id
     WHERE p.domain IS NOT NULL
       AND (p.pagespeed_checked_at IS NULL OR p.pagespeed_checked_at < now() - interval '90 days')
     ORDER BY u.t DESC LIMIT $1`, [limit]);
  const rows = recent.rows;
  if (rows.length < limit) {
    // 2. Never checked first, then the oldest checks, along places_pagespeed_due; best leads first within
    //    a window a few times the batch size, so the index does the work and nothing is sorted at scale.
    const rest = await pool.query<{ id: string; url: string }>(
      `SELECT id, url FROM (
         SELECT id, websites[1] AS url, quality_score FROM places
         WHERE domain IS NOT NULL
           AND (pagespeed_checked_at IS NULL OR pagespeed_checked_at < now() - interval '90 days')
           AND id <> ALL($2::text[])
         ORDER BY pagespeed_checked_at NULLS FIRST LIMIT $3) w
       ORDER BY quality_score DESC LIMIT $1`,
      [limit - rows.length, rows.map((r) => r.id), (limit - rows.length) * 5]);
    rows.push(...rest.rows);
  }
  return requested + await auditMany(rows);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const limit = Number(process.argv[2] ?? Math.floor(config.pagespeedDailyBudget / RUNS_PER_DAY));
  runOnce(limit)
    .then((n) => { console.log(`pagespeed: scored ${n}/${limit}`); return pool.end(); })
    .catch((e) => { console.error(e); process.exit(1); });
}
