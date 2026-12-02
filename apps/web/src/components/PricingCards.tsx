"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Infinity as InfinityIcon, ShieldCheck, Sparkles } from "lucide-react";
import { CURRENCIES, LIFETIME, PLANS, type Currency } from "@/lib/plans";

const savePct = (now: number, was: number) => Math.floor((1 - now / was) * 100);

export function PricingCards({ currentPlan, lifetimeLeft }: { currentPlan?: string; lifetimeLeft?: number | null }) {
  const [cur, setCur] = useState<Currency>("USD");
  const [yearly, setYearly] = useState(false);
  const c = CURRENCIES[cur];
  const money = (usd: number) => usd === 0 ? `${c.symbol}0` : `${c.symbol}${new Intl.NumberFormat("en").format(Math.round(usd * c.rate))}`;
  const per1k = (usd: number) => { const v = usd * c.rate; return `${c.symbol}${v < 10 ? v.toFixed(2) : Math.round(v)}`; };
  const lifetimeOpen = lifetimeLeft == null || lifetimeLeft > 0;

  return (
    <>
      <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-signal-400/60 bg-signal-400/10 px-5 py-4 text-center">
        <p className="flex items-center justify-center gap-2 text-sm font-bold text-ink-950"><Sparkles className="h-4 w-4 text-brand-600" /> Launch pricing: up to 58% off our regular prices</p>
        <p className="mt-1 text-sm text-ink-600">Subscribe during launch and you keep this price for as long as your plan stays active, even after the regular prices return.</p>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <div className="inline-flex rounded-xl bg-ink-100/80 p-1 text-xs font-semibold" role="group" aria-label="Billing period">
          <button onClick={() => setYearly(false)} aria-pressed={!yearly} className={`rounded-lg px-3 py-1.5 ${!yearly ? "bg-white text-ink-950 shadow-sm" : "text-ink-500 hover:text-ink-800"}`}>Monthly</button>
          <button onClick={() => setYearly(true)} aria-pressed={yearly} className={`rounded-lg px-3 py-1.5 ${yearly ? "bg-white text-ink-950 shadow-sm" : "text-ink-500 hover:text-ink-800"}`}>
            Yearly <span className="ml-1 rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] text-white">Pro $5/mo</span>
          </button>
        </div>
        <div className="inline-flex rounded-xl bg-ink-100/80 p-1 text-xs font-semibold" role="group" aria-label="Show prices in">
          {(Object.keys(CURRENCIES) as Currency[]).map((k) => (
            <button key={k} onClick={() => setCur(k)} aria-pressed={cur === k}
              className={`rounded-lg px-3 py-1.5 ${cur === k ? "bg-white text-ink-950 shadow-sm" : "text-ink-500 hover:text-ink-800"}`}>{k}</button>
          ))}
        </div>
      </div>
      {cur !== "USD" && <p className="mt-3 text-center text-xs text-ink-400">Approximate. You&apos;re billed in US dollars; your bank converts.</p>}

      <div className="mx-auto mt-10 grid max-w-5xl gap-5 md:grid-cols-3">
        {PLANS.map((p) => {
          const popular = "popular" in p && p.popular;
          const current = currentPlan === p.id;
          const useYearly = yearly && p.yearly > 0;
          const perMonth = useYearly ? p.yearly / 12 : p.price;
          const checkout = useYearly ? `${p.id}_yearly` : p.id;
          return (
            <div key={p.id} className={`relative flex flex-col rounded-2xl border p-7 ${popular ? "border-brand-500 bg-white shadow-pop ring-4 ring-brand-100" : "card"}`}>
              {popular && <span className="absolute -top-3 left-7 rounded-full bg-brand-600 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">Most popular</span>}
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-sans text-lg font-bold text-ink-950">{p.name}</h3>
                {p.regular > 0 && <span className="rounded-full bg-signal-400 px-2.5 py-1 text-[11px] font-bold text-ink-950">Save {savePct(perMonth, p.regular)}%</span>}
              </div>
              <p className="mt-1 text-sm text-ink-500">{p.blurb}</p>
              <div className="mt-6 flex items-baseline gap-2">
                {p.regular > 0 && <span className="text-xl font-semibold text-ink-400 line-through decoration-2" aria-label={`Regular price ${money(p.regular)} a month`}>{money(p.regular)}</span>}
                <span className="font-display text-5xl font-extrabold text-ink-950">{money(perMonth)}</span>
                {p.price > 0 && <span className="text-sm text-ink-500">/ month</span>}
              </div>
              <p className="mt-2 text-xs text-ink-500">
                {p.price === 0 ? "No card needed, ever"
                  : useYearly ? `Billed ${money(p.yearly)} once a year · launch price`
                  : `Launch price · ${per1k(p.price / p.credits * 1000)} per 1,000 leads`}
              </p>
              <ul className="mt-6 flex-1 space-y-3 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5 text-ink-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />{f}</li>
                ))}
              </ul>
              {current ? (
                <span className="btn-outline mt-8 w-full cursor-default py-3">Your current plan</span>
              ) : p.id === "free" ? (
                <Link href="/login?signup=1" className="btn-outline mt-8 w-full py-3">Start free, no card</Link>
              ) : (
                <a href={`/api/checkout?plan=${checkout}`} className={`${popular ? "btn-primary" : "btn-outline"} mt-8 w-full py-3`}>
                  Get {p.name} for {money(perMonth)}/mo
                </a>
              )}
            </div>
          );
        })}
      </div>

      {/* Lifetime deal */}
      <div className="relative mx-auto mt-8 max-w-5xl overflow-hidden rounded-2xl bg-gradient-to-br from-ink-950 via-ink-900 to-brand-800 p-8 text-white shadow-pop">
        <div className="grid items-center gap-8 md:grid-cols-[1.3fr_1fr]">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-signal-400"><InfinityIcon className="h-4 w-4" /> Lifetime deal · launch only</p>
            <h3 className="mt-3 text-3xl font-extrabold">Pay once. Get Pro for life.</h3>
            <p className="mt-2 text-ink-300">
              Everything in Pro, with 10,000 records every month and no renewals. That&apos;s about 4 months of Pro at its regular price.
              {lifetimeLeft != null && (lifetimeOpen
                ? <> Only the first {LIFETIME.cap} buyers get it: <strong className="text-white">{lifetimeLeft} of {LIFETIME.cap} spots left.</strong></>
                : <> All {LIFETIME.cap} spots are taken.</>)}
            </p>
            <ul className="mt-5 grid gap-2 text-sm sm:grid-cols-2">
              {LIFETIME.features.map((f) => (
                <li key={f} className="flex gap-2 text-ink-200"><Check className="mt-0.5 h-4 w-4 shrink-0 text-signal-400" />{f}</li>
              ))}
            </ul>
          </div>
          <div className="text-center md:text-right">
            <div className="font-display text-6xl font-extrabold">{money(LIFETIME.price)}</div>
            <p className="mt-1 text-sm text-ink-300">one payment</p>
            {currentPlan === "lifetime" ? (
              <span className="btn mt-6 w-full cursor-default bg-white/10 py-3 text-white md:w-auto md:px-8">You have Lifetime</span>
            ) : lifetimeOpen ? (
              <a href="/api/checkout?plan=lifetime" className="btn-signal mt-6 w-full py-3 md:w-auto md:px-8">Claim a lifetime spot</a>
            ) : (
              <span className="btn mt-6 w-full cursor-default bg-white/10 py-3 text-white md:w-auto md:px-8">Sold out</span>
            )}
          </div>
        </div>
      </div>

      <p className="mx-auto mt-8 flex max-w-3xl items-center justify-center gap-2 text-center text-sm text-ink-600">
        <ShieldCheck className="h-5 w-5 shrink-0 text-brand-600" />
        <span><strong className="text-ink-900">14-day money-back guarantee</strong> on every payment, including Lifetime. Not happy? Email hello@leadveed.com for a full refund.</span>
      </p>
    </>
  );
}
