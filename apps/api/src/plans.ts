export type PlanId = "free" | "pro" | "agency";

export interface Plan {
  id: PlanId;
  name: string;
  priceUsd: number;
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
    id: "free", name: "Free", priceUsd: 0, credits: 100, audits: 100, maxExportRows: 100, seats: 1,
    oneCountry: true, whiteLabel: false,
    features: ["100 records a month", "One country of your choice", "100 website audits a month", "Every filter, CSV and Excel export", "API and MCP access"],
  },
  pro: {
    id: "pro", name: "Pro", priceUsd: 12, credits: 5000, audits: 5000, maxExportRows: 5000, seats: 2,
    oneCountry: false, whiteLabel: true,
    features: ["5,000 records a month", "Every country", "5,000 website audits a month", "White-label shareable reports", "Unused records roll over a month"],
  },
  agency: {
    id: "agency", name: "Agency", priceUsd: 49, credits: 50000, audits: 50000, maxExportRows: 50000, seats: 5,
    oneCountry: false, whiteLabel: true,
    features: ["50,000 records a month", "Everything in Pro", "50,000 website audits a month", "5 team seats", "Priority audits"],
  },
};

export function planOf(id: string | null | undefined): Plan {
  return PLANS[id as PlanId] ?? PLANS.free;
}

/**
 * Paddle price ids for each paid plan: PADDLE_PRICE_PRO ($12/month) and PADDLE_PRICE_AGENCY
 * ($49/month). The first catalog's prices were $19/$49/$99, so they are not reused here.
 */
const DEFAULT_PRICES: Record<Exclude<PlanId, "free">, string> = { pro: "", agency: "" };

export function priceIdFor(plan: Exclude<PlanId, "free">): string {
  return process.env[`PADDLE_PRICE_${plan.toUpperCase()}`] || DEFAULT_PRICES[plan];
}

/** Paddle price id -> plan. */
export function planForPrice(priceId: string | undefined | null): PlanId | null {
  if (!priceId) return null;
  for (const id of ["pro", "agency"] as const) {
    const p = priceIdFor(id);
    if (p && p === priceId) return id;
  }
  return null;
}
