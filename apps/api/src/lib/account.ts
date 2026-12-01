import { planOf, type Plan, type PlanId } from "../plans.js";
import type { Brand } from "./sharepage.js";
import { pool } from "./db.js";

export interface Account {
  id: string;
  planId: PlanId;
  plan: Plan;
  credits: number;
  homeCountry: string | null;
  brand: Brand;
}

export async function getAccount(userId: string): Promise<Account | null> {
  const { rows: [u] } = await pool.query<{ id: string; plan: string; credits: number; home_country: string | null; brand: Brand }>(
    "SELECT id, plan, credits, home_country, brand FROM users WHERE id = $1", [userId]);
  if (!u) return null;
  const plan = planOf(u.plan);
  return { id: u.id, planId: plan.id, plan, credits: u.credits, homeCountry: u.home_country?.trim() || null, brand: u.brand ?? {} };
}

/** Website audits used this calendar month (UTC). */
export async function auditsUsed(userId: string): Promise<number> {
  const { rows: [r] } = await pool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM audit_requests WHERE user_id = $1 AND created_at >= date_trunc('month', now())", [userId]);
  return r.n;
}

/** Records exported or unlocked this calendar month (UTC). */
export async function recordsUsed(userId: string): Promise<number> {
  const { rows: [r] } = await pool.query<{ n: number }>(
    `SELECT coalesce(-sum(delta), 0)::int AS n FROM credit_ledger
     WHERE user_id = $1 AND delta < 0 AND reason IN ('unlock', 'export') AND created_at >= date_trunc('month', now())`, [userId]);
  return r.n;
}
