export type PlanId = "free" | "pro" | "agency" | "lifetime";

export interface Plan {
  id: PlanId;
  name: string;
  priceUsd: number;
  /** Lifetime is a one-time payment; the others are monthly (Pro can also be paid yearly). */
  oneTime?: boolean;
  /** Records each month. 1 credit = 1 lead unlocked or exported (re-exporting a lead you already have is free). */
  credits: number;
  /** Website audits (Google PageSpeed checks) each month. */
  audits: number;
  maxExportRows: number;
  seats: number;
  /** Free accounts search and export one country of their choice; paid plans get every country. */
  oneCountry: boolean;
  /** "Prepared by" branding on shareable pages. */
  whiteLabel: boolean;
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free", name: "Free", priceUsd: 0, credits: 500, audits: 100, maxExportRows: 500, seats: 1,
    oneCountry: false, whiteLabel: false,
    features: ["500 records a month", "Every country", "100 website audits a month", "Every filter, CSV and Excel export", "API and MCP access"],
  },
  pro: {
    id: "pro", name: "Pro", priceUsd: 7, credits: 10000, audits: 5000, maxExportRows: 10000, seats: 2,
    oneCountry: false, whiteLabel: true,
    features: ["10,000 records a month", "Every country", "5,000 website audits a month", "White-label shareable reports", "Unused records roll over a month"],
  },
  agency: {
    id: "agency", name: "Agency", priceUsd: 29, credits: 100000, audits: 50000, maxExportRows: 50000, seats: 5,
    oneCountry: false, whiteLabel: true,
    features: ["Unlimited records (fair use: 100,000 a month)", "Everything in Pro", "50,000 website audits a month", "5 team seats", "Priority audits"],
  },
  lifetime: {
    id: "lifetime", name: "Lifetime", priceUsd: 49, oneTime: true, credits: 10000, audits: 5000, maxExportRows: 10000, seats: 2,
    oneCountry: false, whiteLabel: true,
    features: ["Everything in Pro, for life", "10,000 records every month", "One payment, no renewals", "Only for the first 200 buyers"],
  },
};

/** The lifetime deal closes after this many sales. */
export const LIFETIME_CAP = 200;

export function planOf(id: string | null | undefined): Plan {
  return PLANS[id as PlanId] ?? PLANS.free;
}

/**
 * Paddle price ids, from the environment:
 *   PADDLE_PRICE_PRO ($7/month), PADDLE_PRICE_PRO_YEARLY ($60/year), PADDLE_PRICE_AGENCY ($29/month)
 *   and PADDLE_PRICE_LIFETIME ($49 one-time). Older catalogs' prices ($19/$49/$99, $12/$49) are not used.
 */
export type CheckoutId = "pro" | "pro_yearly" | "agency" | "lifetime";
export const CHECKOUT_PLAN: Record<CheckoutId, Exclude<PlanId, "free">> = {
  pro: "pro", pro_yearly: "pro", agency: "agency", lifetime: "lifetime",
};

export function priceIdFor(id: CheckoutId): string {
  return process.env[`PADDLE_PRICE_${id.toUpperCase()}`] || "";
}

/** Paddle price id -> plan. */
export function planForPrice(priceId: string | undefined | null): PlanId | null {
  if (!priceId) return null;
  for (const id of Object.keys(CHECKOUT_PLAN) as CheckoutId[]) {
    const p = priceIdFor(id);
    if (p && p === priceId) return CHECKOUT_PLAN[id];
  }
  return null;
}
