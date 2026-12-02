import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Globe2, KeyRound, Palette, Gauge } from "lucide-react";
import { auth } from "@/auth";
import { ApiKeys, BrandingForm } from "@/components/AccountForms";
import { CountryPicker } from "@/components/CountryPicker";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { api, getMe, getStats, safe } from "@/lib/api";
import { countryName, flag, nf } from "@/lib/format";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

const API_URL = process.env.PUBLIC_API_URL ?? "https://api.leadveed.com";

export default async function Account() {
  if (!(await auth())?.user) redirect("/login?next=/account");
  const [me, stats, keys] = await Promise.all([
    getMe(), getStats(),
    safe(api<{ keys: { id: number; name: string; prefix: string; created_at: string; last_used_at: string | null }[] }>("/v1/me/keys")),
  ]);
  if (!me) {
    return (<><Header /><main className="mx-auto max-w-3xl flex-1 px-4 py-20 text-center text-ink-500">We couldn&apos;t load your account. Please refresh in a moment.</main></>);
  }
  const usedPct = (n: number, of: number) => `${Math.min(100, (n / Math.max(of, 1)) * 100)}%`;

  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-10 sm:px-6">
        <div>
          <h1 className="text-3xl font-extrabold text-ink-950">Your account</h1>
          <p className="mt-1 text-ink-500">{me.user.email} · {me.plan.name} plan</p>
        </div>

        <section className="card p-6">
          <h2 className="flex items-center gap-2 font-sans font-bold text-ink-950"><Gauge className="h-4 w-4" /> This month ({me.usage.month})</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Meter label="Records left" value={me.user.credits} hint={`${nf.format(me.usage.records)} used this month · ${nf.format(me.plan.credits)} a month`} width={usedPct(me.user.credits, me.plan.credits)} />
            <Meter label="Website audits left" value={me.usage.auditsLeft} hint={`${nf.format(me.usage.audits)} of ${nf.format(me.plan.audits)} used`} width={usedPct(me.usage.auditsLeft, me.plan.audits)} />
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/pricing" className="btn-primary btn-sm">{me.plan.id === "free" ? "Upgrade" : "Change plan"}</Link>
            {me.plan.id !== "free" && (
              <a href={process.env.BILLING_PORTAL_URL || "https://whop.com/@me/settings/orders/"} className="btn-outline btn-sm">Card, invoices and cancelling</a>
            )}
          </div>
          {me.plan.id !== "free" && <p className="mt-3 text-xs text-ink-500">Cancelling keeps your plan until the end of the period you&apos;ve paid for.</p>}
        </section>

        {me.plan.oneCountry && (
          <section className="card p-6">
            <h2 className="flex items-center gap-2 font-sans font-bold text-ink-950"><Globe2 className="h-4 w-4" /> Your country</h2>
            <p className="mt-2 text-sm text-ink-500">
              {me.user.home_country ? <>The free plan covers <b className="text-ink-900">{flag(me.user.home_country)} {countryName(me.user.home_country)}</b>. You can change it once a week.</> : "The free plan covers one country. Pick yours."}
              {" "}<Link href="/pricing" className="font-semibold text-brand-700">Paid plans</Link> cover every country.
            </p>
            <div className="mt-4"><CountryPicker compact countries={stats?.byCountry ?? []} current={me.user.home_country} /></div>
          </section>
        )}

        <section className="card p-6" id="branding">
          <h2 className="flex items-center gap-2 font-sans font-bold text-ink-950"><Palette className="h-4 w-4" /> White-label branding</h2>
          <p className="mt-2 text-sm text-ink-500">Shown as “Prepared by” on shareable pages you export, so you can send a client a list of leads under your own name.</p>
          <BrandingForm initial={me.user.brand ?? {}} enabled={me.plan.whiteLabel} />
        </section>

        <section className="card p-6" id="api">
          <h2 className="flex items-center gap-2 font-sans font-bold text-ink-950"><KeyRound className="h-4 w-4" /> API keys and MCP</h2>
          <p className="mt-2 text-sm text-ink-500">
            Search, unlock and export your leads from Claude, Cursor, or anything that speaks MCP, or from your own code. Your MCP endpoint is <code className="rounded bg-ink-100 px-1.5 py-0.5 text-ink-800">{API_URL}/mcp</code>.
            A key carries your plan, your country and your monthly allowance; it isn&apos;t a way round them.
          </p>
          <ApiKeys initial={keys?.keys ?? []} mcpUrl={`${API_URL}/mcp`} apiUrl={API_URL} />
        </section>
      </main>
      <Footer />
    </>
  );
}

function Meter({ label, value, hint, width }: { label: string; value: number; hint: string; width: string }) {
  return (
    <div>
      <div className="text-sm text-ink-500">{label}</div>
      <div className="mt-1 font-display text-4xl font-extrabold tabular-nums text-ink-950">{nf.format(value)}</div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400" style={{ width }} /></div>
      <p className="mt-2 text-xs text-ink-500">{hint}</p>
    </div>
  );
}
