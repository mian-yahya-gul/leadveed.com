import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { getStats } from "@/lib/api";
import { countrySlug, seoCountries } from "@/lib/countries-seo";
import { countryName, flag, nf } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Business databases by country: B2B lead lists",
  description: "B2B business databases for every major country: counts of businesses with phones, websites and emails, ready to filter by city and category and export.",
  alternates: { canonical: "/business-database" },
};

export default async function CountriesHub() {
  const stats = await getStats();
  const list = seoCountries(stats);
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6">
        <h1 className="text-4xl font-extrabold text-ink-950">Business databases by country</h1>
        <p className="mt-4 text-lg text-ink-700">LeadVeed covers {nf.format(stats?.leads ?? 0)} businesses in {nf.format(stats?.countries ?? 0)} countries. Pick a country to see how many businesses it has, how many have a phone, website or email, and lead lists by city and business type.</p>
        <ul className="mt-8 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => (
            <li key={c.country}><Link href={`/business-database/${countrySlug(c.country)}`} className="flex justify-between rounded-xl border border-ink-100 px-4 py-2.5 hover:bg-ink-50">
              <span className="text-ink-900">{flag(c.country)} {countryName(c.country)}</span><span className="text-sm text-ink-500">{nf.format(c.n)}</span>
            </Link></li>
          ))}
        </ul>
      </main>
      <Footer />
    </>
  );
}
