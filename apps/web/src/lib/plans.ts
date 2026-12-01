// Keep in step with apps/api/src/plans.ts (the API is the source of truth for credits).
export const PLANS = [
  {
    id: "free", name: "Free", price: 0, credits: 100, blurb: "Work your own market, free every month.",
    features: ["100 records a month", "One country of your choice", "100 website audits a month", "Every filter, CSV and Excel export", "API and MCP access"],
  },
  {
    id: "pro", name: "Pro", price: 12, credits: 5000, blurb: "For freelancers and agencies prospecting every week.", popular: true,
    features: ["5,000 records a month", "Every country", "5,000 website audits a month", "White-label shareable reports", "Unused records roll over a month"],
  },
  {
    id: "agency", name: "Agency", price: 49, credits: 50000, blurb: "For teams running outbound at scale.",
    features: ["50,000 records a month", "Everything in Pro", "50,000 website audits a month", "5 team seats", "Priority audits"],
  },
] as const;

export type PlanId = (typeof PLANS)[number]["id"];
export type PaidPlanId = Exclude<PlanId, "free">;

export function isPaidPlan(id: string): id is PaidPlanId {
  return id === "pro" || id === "agency";
}

/** Server-side only: Paddle price ids from PADDLE_PRICE_PRO / PADDLE_PRICE_AGENCY. Keep in step with the API. */
export function paddlePriceId(plan: PaidPlanId): string {
  return process.env[`PADDLE_PRICE_${plan.toUpperCase()}`] ?? "";
}

/** Rough display conversions; billing is always in USD. Update now and then. */
export const CURRENCIES = {
  USD: { symbol: "$", rate: 1 },
  PKR: { symbol: "Rs ", rate: 280 },
  AED: { symbol: "AED ", rate: 3.67 },
  SAR: { symbol: "SAR ", rate: 3.75 },
  GBP: { symbol: "£", rate: 0.79 },
} as const;
export type Currency = keyof typeof CURRENCIES;
