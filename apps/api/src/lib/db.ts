import pg from "pg";
import { config } from "../config.js";

// Keep DATE columns as "YYYY-MM-DD" strings instead of local-time Date objects.
pg.types.setTypeParser(1082, (v) => v);

// A query nobody is waiting for any more must not hold one of the 20 connections: when the disk is
// slow (a big import, a cold cache), stuck searches used to fill the pool and every page timed out.
// 60s is past Cloudflare's patience for a page but leaves room for exports and stats.
export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 20,
  statement_timeout: 60_000,
  connectionTimeoutMillis: 30_000,
});

export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const r = await fn(c);
    await c.query("COMMIT");
    return r;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
