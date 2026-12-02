// Keep in step with apps/api/src/plans.ts (the API is the source of truth for credits).
// `price` is the launch price we charge now; `regular` is the normal price it replaces.
export const PLANS = [
  {
    id: "free", name: "Free", price: 0, regular: 0, yearly: 0, credits: 100, blurb: "Real leads every month, free for good.",
    features: ["100 records a month", "Every country", "100 website audits a month", "Every filter, CSV and Excel export", "API and MCP access"],
  },
  {
    id: "pro", name: "Pro", price: 7, regular: 12, yearly: 60, credits: 10000, blurb: "For freelancers and agencies prospecting every week.", popular: true,
    features: ["10,000 records a month", "Every country", "5,000 website audits a month", "White-label shareable reports", "Unused records roll over a month"],
  },
  {
    id: "agency", name: "Agency", price: 29, regular: 49, yearly: 0, credits: 100000, blurb: "For teams running outbound at scale.",
    features: ["Unlimited records (fair use: 100,000 a month)", "Everything in Pro", "50,000 website audits a month", "5 team seats", "Priority audits"],
  },
] as const;

/** The one-time Lifetime deal: Pro for life, for the first LIFETIME_CAP buyers. */
export const LIFETIME = {
  id: "lifetime", name: "Lifetime", price: 49, credits: 10000, cap: 200,
  features: ["Everything in Pro, for life", "10,000 records every month", "One payment, no renewals", "14-day money-back guarantee"],
} as const;

export type PlanId = (typeof PLANS)[number]["id"] | "lifetime";

/** What /checkout?plan= accepts. Each maps to one Paddle price. */
export const CHECKOUTS = {
  pro: { plan: "pro", label: "Pro", price: "$7 a month", note: "10,000 records every month. Cancel any time." },
  pro_yearly: { plan: "pro", label: "Pro, yearly", price: "$60 a year ($5 a month)", note: "10,000 records every month, paid once a year. Cancel any time." },
  agency: { plan: "agency", label: "Agency", price: "$29 a month", note: "Unlimited records under fair use (100,000 a month). Cancel any time." },
  lifetime: { plan: "lifetime", label: "Lifetime deal", price: "$49 once", note: "Pro for life: 10,000 records every month, no renewals." },
} as const;
export type CheckoutId = keyof typeof CHECKOUTS;

export function isCheckout(id: string): id is CheckoutId {
  return Object.prototype.hasOwnProperty.call(CHECKOUTS, id);
}

/** Server-side only: Paddle price ids from PADDLE_PRICE_PRO / _PRO_YEARLY / _AGENCY / _LIFETIME. Keep in step with the API. */
export function paddlePriceId(id: CheckoutId): string {
  return process.env[`PADDLE_PRICE_${id.toUpperCase()}`] ?? "";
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
