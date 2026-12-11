import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PricingCards } from "@/components/PricingCards";
import { api, getMe, safe } from "@/lib/api";
import { Check, X } from "lucide-react";

export const metadata: Metadata = { title: "Pricing: free plan, Pro from $5 a month", alternates: { canonical: "/pricing" }, description: "Start free with 100 leads a month in every country. Launch pricing: Pro from $5 a month, or Pro for life for $49 once." };

export default async function Pricing() {
  const [me, stock] = await Promise.all([getMe(), safe(api<{ left: number }>("/v1/lifetime", { userId: null }))]);
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Pricing</p>
          <h1 className="mt-3 text-4xl font-extrabold text-ink-950 sm:text-5xl">Pay for leads, not for seats</h1>
          <p className="mt-5 text-lg text-ink-500">One record is one business with every contact detail we have. Records you already have stay yours: re-export them any time for free.</p>
        </div>
        <PricingCards currentPlan={me?.user.plan} lifetimeLeft={stock?.left ?? null} />
        <Compare />
        <div className="mx-auto mt-20 grid max-w-5xl gap-6 md:grid-cols-2">
          {[
            ["What counts as a record?", "Unlocking or exporting one business. Searching, filtering, quality scores, website scores you can see, and re-exporting leads you already have are free."],
            ["Do records roll over?", "On Pro, Agency and Lifetime, unused records carry into the next month, up to twice your allowance. The free plan resets to 100 each month."],
            ["Will my launch price go up?", "No. If you subscribe at a launch price, you keep it for as long as your plan stays active. New customers pay the regular price once launch pricing ends."],
            ["What does \"fair use\" mean on Agency?", "Export as much as your team needs. Fair use is 100,000 records a month; if you need more than that, email us and we'll sort it out."],
            ["Can I cancel?", "Any time, from the billing portal. You keep your plan until the end of the period you paid for, and you keep every lead you unlocked."],
          ].map(([q, a]) => (
            <div key={q} className="card p-6"><h3 className="font-sans font-bold text-ink-950">{q}</h3><p className="mt-2 text-sm leading-6 text-ink-500">{a}</p></div>
          ))}
        </div>
        <p className="mt-12 text-center text-sm text-ink-500">Payments are processed securely by Whop. Cards from the US, UK, EU, Canada, Australia and most other countries are accepted.</p>
      </main>
      <Footer />
    </>
  );
}

/** Public list prices, checked on 2 December 2026. */
const ROWS: [string, string, string, string][] = [
  ["Free plan", "100 records a month, every country", "100 a month, one country", "Limited credits"],
  ["Cheapest paid plan", "$7 a month ($5 yearly)", "$12 a month", "From $49 per user a month"],
  ["Records on that plan", "10,000 a month", "5,000 a month", "Credit based"],
  ["Pay once, use for life", "Yes, $49 (first 200 buyers)", "No", "No"],
  ["14-day refund", "Yes", "Yes", "Not stated"],
];

function Compare() {
  const cell = (v: string) => v === "Yes" ? <Check className="mx-auto h-5 w-5 text-brand-600" aria-label="Yes" />
    : v === "No" ? <X className="mx-auto h-5 w-5 text-ink-300" aria-label="No" /> : v;
  return (
    <section className="mx-auto mt-20 max-w-5xl">
      <h2 className="text-center text-3xl font-extrabold text-ink-950">More leads for less</h2>
      <p className="mt-2 text-center text-ink-500">How LeadVeed&apos;s launch prices compare with popular alternatives.</p>
      <div className="mt-8 overflow-x-auto rounded-2xl border border-ink-100">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-ink-50 text-left">
            <tr>
              <th className="px-5 py-4 font-semibold text-ink-500"></th>
              <th className="bg-brand-50 px-5 py-4 text-center font-bold text-brand-700">LeadVeed</th>
              <th className="px-5 py-4 text-center font-semibold text-ink-700">Frontage Leads</th>
              <th className="px-5 py-4 text-center font-semibold text-ink-700">Apollo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {ROWS.map(([label, a, b, d]) => (
              <tr key={label}>
                <td className="px-5 py-4 font-medium text-ink-800">{label}</td>
                <td className="bg-brand-50/60 px-5 py-4 text-center font-semibold text-ink-950">{cell(a)}</td>
                <td className="px-5 py-4 text-center text-ink-600">{cell(b)}</td>
                <td className="px-5 py-4 text-center text-ink-600">{cell(d)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-center text-xs text-ink-400">Competitor prices are from their public pricing pages on 2 December 2026 and may have changed since.</p>
    </section>
  );
}
