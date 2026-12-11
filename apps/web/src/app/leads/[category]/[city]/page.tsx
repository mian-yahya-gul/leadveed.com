import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { api, safe } from "@/lib/api";
import { countryName, humanize, nf } from "@/lib/format";
import { contactRule, PITCH } from "@/lib/pitch";
import { findCategory, findCity, leadTerm, searchQs, SEO_CATEGORIES, SEO_CITIES, type SeoCategory, type SeoCity } from "@/lib/seo-pages";
import type { SearchResponse } from "@/lib/types";

// The API client reads request headers, so these pages render on each request.
export const dynamic = "force-dynamic";
type P = { params: Promise<{ category: string; city: string }> };

async function load(c: SeoCategory, city: SeoCity) {
  const [all, noSite] = await Promise.all([
    safe(api<SearchResponse>(`/v1/search?${searchQs(c, city, "&per_page=1")}`, { userId: null })),
    safe(api<SearchResponse>(`/v1/search?${searchQs(c, city, "&has_website=false&per_page=10")}`, { userId: null })),
  ]);
  return { all, noSite };
}

async function resolve(params: P["params"]) {
  const p = await params;
  const c = findCategory(p.category), city = findCity(p.city);
  if (!c || !city) notFound();
  return { c, city };
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { c, city } = await resolve(params);
  const { all, noSite } = await load(c, city);
  const total = all?.summary.matching ?? 0, without = noSite?.summary.matching ?? 0;
  return {
    // Lead with "leads" / "lead list": buyer terms. "Dentists in Lahore" alone pulls people looking for a dentist.
    title: `${leadTerm(c)} in ${city.name}: ${nf.format(without)} with no website`,
    description: `${leadTerm(c)} list for ${city.name}, ${countryName(city.country)}: ${nf.format(total)} businesses, ${nf.format(without)} with no website, with phones and addresses. For agencies and sales teams.`,
    alternates: { canonical: `/leads/${c.slug}/${city.slug}` },
    robots: total < 10 ? { index: false, follow: true } : undefined,
  };
}

export default async function LeadLanding({ params }: P) {
  const { c, city } = await resolve(params);
  const { all, noSite } = await load(c, city);
  const s = all?.summary;
  const total = s?.matching ?? 0, without = noSite?.summary.matching ?? 0;
  const pct = total ? Math.round((without / total) * 100) : 0;
  const answer = `LeadVeed lists ${nf.format(total)} ${c.many.toLowerCase()} in ${city.name}, ${countryName(city.country)}. ${nf.format(without)} of them (${pct}%) have no website, and ${nf.format(s?.withPhone ?? 0)} have a phone number, which makes them ready prospects for web design, SEO and marketing services. This page is for agencies and sales teams building a prospect list, not a directory for finding a ${c.one}.`;
  // Both from the no-website search, so these are counts of prospects, not of every business.
  const phone = noSite?.summary.withPhone ?? 0, email = noSite?.summary.withEmail ?? 0;
  const share = (n: number) => (without ? Math.round((n / without) * 100) : 0);
  const socialOnly = Math.max((s?.withWebsite ?? 0) - (s?.realWebsite ?? 0), 0);
  const types = (noSite?.facets.category_label ?? []).slice(0, 6);
  const pitch = PITCH[c.slug];
  const faq: [string, string][] = [
    [`How many ${c.many.toLowerCase()} in ${city.name} have no website?`, `${nf.format(without)} out of ${nf.format(total)} (${pct}%), according to LeadVeed's latest data.`],
    [`How do I get a list of ${c.many.toLowerCase()} in ${city.name}?`, `Create a free LeadVeed account, open the search for ${c.many.toLowerCase()} in ${city.name}, and export the results. The free plan includes 100 records a month; Pro starts at $5 a month.`],
    ["Where does the data come from?", "From open datasets: Overture Maps (CDLA Permissive 2.0) and All The Places (CC0), merged and scored for quality by LeadVeed."],
  ];
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Leads", item: "https://leadveed.com/leads" },
        { "@type": "ListItem", position: 2, name: leadTerm(c), item: `https://leadveed.com/leads/${c.slug}` },
        { "@type": "ListItem", position: 3, name: `${leadTerm(c)} in ${city.name}` },
      ] },
      { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
  // Same-country cities first, then the main markets.
  const others = [...SEO_CITIES.filter((x) => x.slug !== city.slug && x.country === city.country), ...SEO_CITIES.filter((x) => x.country !== city.country)].slice(0, 12);
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
        <nav className="text-sm text-ink-500"><Link href="/leads" className="hover:text-ink-900">Leads</Link> / <Link href={`/leads/${c.slug}`} className="hover:text-ink-900">{leadTerm(c)}</Link> / {city.name}</nav>
        <h1 className="mt-3 text-4xl font-extrabold text-ink-950">{leadTerm(c)} in {city.name}: {c.many.toLowerCase()} without a website</h1>
        <p className="mt-4 text-lg leading-8 text-ink-700">{answer}</p>

        <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[["Listed", total], ["No website", without], ["With phone", s?.withPhone ?? 0], ["With email", s?.withEmail ?? 0]].map(([k, v]) => (
            <div key={k as string} className="card p-4"><dt className="text-xs uppercase tracking-wider text-ink-500">{k}</dt><dd className="mt-1 text-2xl font-bold text-ink-950">{nf.format(v as number)}</dd></div>
          ))}
        </dl>

        {without > 0 ? (
          <section className="mt-10">
            <h2 className="text-2xl font-bold text-ink-950">How you can reach them</h2>
            <p className="mt-3 leading-7 text-ink-700">
              Of the {nf.format(without)} {c.many.toLowerCase()} in {city.name} with no website, {nf.format(phone)} ({share(phone)}%) have a phone number and {nf.format(email)} ({share(email)}%) have an email address.
              {" "}{phone >= email ? "Plan on calling or messaging first, and use email where you have it." : "Email reaches more of them than the phone does."}
            </p>
            {socialOnly > 0 ? (
              <p className="mt-3 leading-7 text-ink-700">
                Another {nf.format(socialOnly)} list only a social page or similar link instead of their own domain. They already want to be found online, so they are worth a second round.
              </p>
            ) : null}
            {types.length > 1 ? (
              <>
                <h3 className="mt-6 font-semibold text-ink-900">Types of business without a website</h3>
                <ul className="mt-2 divide-y divide-ink-100 text-sm">
                  {types.map((t) => <li key={t.value} className="flex justify-between py-2"><span className="text-ink-700">{humanize(t.value)}</span><span className="font-medium text-ink-900">{nf.format(t.count)}</span></li>)}
                </ul>
              </>
            ) : null}
          </section>
        ) : null}

        <section className="mt-10">
          <h2 className="text-2xl font-bold text-ink-950">How to pitch a {c.one} in {city.name}</h2>
          <p className="mt-3 leading-7 text-ink-700">{pitch.need} Offer {pitch.offer}.</p>
          <p className="mt-3 leading-7 text-ink-700">{contactRule(city.country)}</p>
          <p className="mt-3 text-ink-700">
            Read next: <Link href="/guides/cold-call-script-for-businesses-without-a-website" className="underline underline-offset-2">a cold call script</Link> or <Link href="/guides/how-to-find-web-design-clients" className="underline underline-offset-2">how to find web design clients</Link>.
          </p>
        </section>

        {noSite?.hits.length ? (
          <section className="mt-10">
            <h2 className="text-2xl font-bold text-ink-950">Sample: {c.many.toLowerCase()} in {city.name} with no website</h2>
            <ul className="mt-4 divide-y divide-ink-100 rounded-2xl border border-ink-100">
              {noSite.hits.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <Link href={`/lead/${l.id}`} className="font-medium text-ink-900 hover:underline">{l.name}</Link>
                  <span className="text-sm text-ink-500">Quality {l.quality.score}/100</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="mt-10 flex flex-wrap gap-3">
          <Link href={`/search?${searchQs(c, city, "&has_website=false")}`} className="btn-primary px-5 py-3">See all {nf.format(without)} leads <ArrowRight className="h-4 w-4" /></Link>
          <Link href="/login?signup=1" className="btn px-5 py-3 ring-1 ring-ink-200">Get 100 free leads a month</Link>
        </div>

        <section className="mt-14">
          <h2 className="text-2xl font-bold text-ink-950">Questions</h2>
          {faq.map(([q, a]) => (<div key={q} className="mt-5"><h3 className="font-semibold text-ink-900">{q}</h3><p className="mt-1 text-ink-600">{a}</p></div>))}
        </section>

        <section className="mt-14">
          <h2 className="text-xl font-bold text-ink-950">{c.many} in other cities</h2>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {others.map((o) => <Link key={o.slug} href={`/leads/${c.slug}/${o.slug}`} className="rounded-full border border-ink-200 px-3 py-1 text-ink-700 hover:bg-ink-50">{o.name}</Link>)}
          </div>
          <h2 className="mt-8 text-xl font-bold text-ink-950">Other businesses in {city.name}</h2>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {SEO_CATEGORIES.filter((x) => x.slug !== c.slug).map((o) => <Link key={o.slug} href={`/leads/${o.slug}/${city.slug}`} className="rounded-full border border-ink-200 px-3 py-1 text-ink-700 hover:bg-ink-50">{o.many}</Link>)}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
