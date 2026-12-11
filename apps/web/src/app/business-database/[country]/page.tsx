import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { getStats } from "@/lib/api";
import { findCountry } from "@/lib/countries-seo";
import { countryName, flag, nf } from "@/lib/format";
import { contactRule } from "@/lib/pitch";
import { SEO_CATEGORIES, SEO_CITIES, type SeoCity } from "@/lib/seo-pages";

// The API client reads request headers, so these pages render on each request (stats are cached by the API).
export const dynamic = "force-dynamic";
type P = { params: Promise<{ country: string }> };

async function resolve(params: P["params"]) {
  const stats = await getStats();
  const c = findCountry(stats, (await params).country);
  if (!c) notFound();
  return { c, stats };
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { c } = await resolve(params);
  const name = countryName(c.country);
  return {
    title: `${name} business database: ${nf.format(c.n)} B2B leads`,
    description: `Download a ${name} business database and B2B lead lists: ${nf.format(c.n)} businesses with phone numbers, websites and emails, by city and category. 100 free leads a month.`,
    alternates: { canonical: `/business-database/${(await params).country}` },
  };
}

export default async function CountryDatabase({ params }: P) {
  const { c } = await resolve(params);
  const name = countryName(c.country);
  const pct = (x?: number) => (x != null && c.n ? Math.round((x / c.n) * 100) : null);
  const web = pct(c.website), phone = pct(c.phone), email = pct(c.email);
  const facts = [
    phone != null ? `${phone}% have a phone number` : null,
    web != null ? `${web}% list a website` : null,
    email != null ? `${email}% have an email address` : null,
  ].filter(Boolean).join(", ");
  const answer = `LeadVeed lists ${nf.format(c.n)} businesses in ${name}${facts ? `: ${facts}` : ""}. Agencies and sales teams use it to build lead lists by business type and city, find businesses with no website, and export them to CSV or Excel. The first 100 records each month are free.`;
  const cities = SEO_CITIES.filter((x) => x.country === c.country);
  const faq: [string, string][] = [
    [`Where can I get a list of businesses in ${name}?`, `Sign up free on LeadVeed, choose ${name} as the country, pick a business type and city, and export. The free plan includes 100 records a month; Pro is $7 a month for 10,000 exports.`],
    [`How many businesses are in the ${name} database?`, `${nf.format(c.n)} in LeadVeed's current release, merged from Overture Maps and All The Places and refreshed monthly.`],
    [`Can I cold call or email businesses in ${name}?`, contactRule(c.country as SeoCity["country"]) + " This is general information, not legal advice."],
  ];
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Business databases", item: "https://leadveed.com/business-database" },
        { "@type": "ListItem", position: 2, name: `${name} business database` },
      ] },
      { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
        <nav className="text-sm text-ink-500"><Link href="/business-database" className="hover:text-ink-900">Business databases</Link> / {name}</nav>
        <h1 className="mt-3 text-4xl font-extrabold text-ink-950">{flag(c.country)} {name} business database and B2B leads</h1>
        <p className="mt-4 text-lg leading-8 text-ink-700">{answer}</p>

        <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {([["Businesses", nf.format(c.n)], ["With phone", c.phone != null ? nf.format(c.phone) : "–"], ["With website", c.website != null ? nf.format(c.website) : "–"], ["With email", c.email != null ? nf.format(c.email) : "–"]] as const).map(([k, v]) => (
            <div key={k} className="card p-4"><dt className="text-xs uppercase tracking-wider text-ink-500">{k}</dt><dd className="mt-1 text-2xl font-bold text-ink-950">{v}</dd></div>
          ))}
        </dl>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={`/search?country=${c.country}`} className="btn-primary px-5 py-3">Search businesses in {name} <ArrowRight className="h-4 w-4" /></Link>
          <Link href="/login?signup=1" className="btn px-5 py-3 ring-1 ring-ink-200">Get 100 free leads a month</Link>
        </div>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-ink-950">Lead lists in {name} by business type</h2>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {SEO_CATEGORIES.map((x) => <Link key={x.slug} href={`/search?country=${c.country}&category=${x.key}`} className="rounded-full border border-ink-200 px-3 py-1 text-ink-700 hover:bg-ink-50">{x.many}</Link>)}
          </div>
        </section>

        {cities.length ? (
          <section className="mt-12">
            <h2 className="text-2xl font-bold text-ink-950">City lead lists in {name}</h2>
            {cities.map((city) => (
              <div key={city.slug} className="mt-4">
                <h3 className="font-semibold text-ink-900">{city.name}</h3>
                <div className="mt-2 flex flex-wrap gap-2 text-sm">
                  {SEO_CATEGORIES.slice(0, 12).map((x) => <Link key={x.slug} href={`/leads/${x.slug}/${city.slug}`} className="rounded-full border border-ink-200 px-3 py-1 text-ink-700 hover:bg-ink-50">{x.many}</Link>)}
                </div>
              </div>
            ))}
          </section>
        ) : null}

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-ink-950">What is in each record</h2>
          <p className="mt-3 leading-7 text-ink-700">Business name and category, phone, email where listed, website (and whether it is a real domain or only a social page), full address with map position, social profiles, a 0 to 100 quality score and, on request, a Google PageSpeed score for the website. Data comes from Overture Maps (CDLA Permissive 2.0) and All The Places (CC0).</p>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-ink-950">Questions</h2>
          {faq.map(([q, a]) => (<div key={q} className="mt-5"><h3 className="font-semibold text-ink-900">{q}</h3><p className="mt-1 text-ink-600">{a}</p></div>))}
        </section>
      </main>
      <Footer />
    </>
  );
}
