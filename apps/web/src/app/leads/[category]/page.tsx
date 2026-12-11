import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { api, safe } from "@/lib/api";
import { nf } from "@/lib/format";
import { PITCH } from "@/lib/pitch";
import { findCategory, listTitle, SEO_CATEGORIES, SEO_CITIES, type SeoCategory } from "@/lib/seo-pages";
import type { SearchResponse } from "@/lib/types";

// The API client reads request headers, so these pages render on each request.
export const dynamic = "force-dynamic";
type P = { params: Promise<{ category: string }> };

/**
 * The worldwide search scans the whole table and can take a minute, too slow for a visitor or Googlebot.
 * So answers are kept in memory and in a file that survives restarts, served even when old, and refreshed
 * in the background once a week. Only the very first visit to a category ever waits for the search.
 */
type Entry = { at: number; data: SearchResponse };
// .next/cache survives rebuilds and restarts (the service has a private /tmp that is wiped on restart).
const FILE = join(process.cwd(), ".next", "cache", "leadveed-category-counts.json");
// Counts only change with the monthly data release, and each refresh ties up the search engine for a while.
const REFRESH = 7 * 24 * 60 * 60 * 1000;
let cache: Record<string, Entry> | null = null;
const inflight = new Map<string, Promise<SearchResponse | null>>();
/** The API counts at most this many matches for a worldwide search. */
const CAP = 100_000;

async function store() {
  if (!cache) {
    try { cache = JSON.parse(await readFile(FILE, "utf8")) as Record<string, Entry>; } catch { cache = {}; }
  }
  return cache;
}

function refresh(c: SeoCategory) {
  let p = inflight.get(c.key);
  if (!p) {
    p = safe(api<SearchResponse>(`/v1/search?category=${c.key}&per_page=1`, { userId: null })).then(async (data) => {
      if (data) {
        const all = await store();
        all[c.key] = { at: Date.now(), data };
        await writeFile(FILE, JSON.stringify(all)).catch(() => {});
      }
      return data;
    }).finally(() => inflight.delete(c.key));
    inflight.set(c.key, p);
  }
  return p;
}

async function load(c: SeoCategory) {
  const hit = (await store())[c.key];
  if (!hit) return refresh(c);
  if (Date.now() - hit.at > REFRESH) void refresh(c);
  return hit.data;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = findCategory((await params).category);
  if (!c) notFound();
  return {
    title: listTitle(c),
    description: `Build a ${c.one} email and phone list in any city or country: ${c.many.toLowerCase()} with emails, phone numbers, websites and quality scores. Export to CSV or Excel. 100 free leads a month.`,
    alternates: { canonical: `/leads/${c.slug}` },
  };
}

export default async function CategoryList({ params }: P) {
  const c = findCategory((await params).category);
  if (!c) notFound();
  const data = await load(c);
  const s = data?.summary;
  const n = s?.matching ?? 0;
  const capped = n >= CAP;
  const total = capped ? `${nf.format(CAP)}+` : nf.format(n);
  // When the count is capped, the field counts describe the top records by quality score, not every record.
  const base = capped ? `Of the top ${nf.format(CAP)} by quality score` : `Of these`;
  const pct = (x: number) => (n ? Math.round((x / n) * 100) : 0);
  const many = c.many.toLowerCase();
  const answer = `LeadVeed has ${total} ${many} worldwide that you can filter by country and city and export as a lead list. ${base}, ${nf.format(s?.withEmail ?? 0)} (${pct(s?.withEmail ?? 0)}%) have an email address, ${nf.format(s?.withPhone ?? 0)} (${pct(s?.withPhone ?? 0)}%) have a phone number and ${nf.format(s?.realWebsite ?? 0)} have their own website. The free plan exports 100 records a month; Pro is $7 a month.`;
  const pitch = PITCH[c.slug];
  const faq: [string, string][] = [
    [`How do I get a ${c.one} email list?`, `Sign up free on LeadVeed, search for ${many}, pick a country or city, turn on the "has email" filter and export to CSV or Excel. The free plan includes 100 records a month in every country.`],
    [`How much does a ${c.one} email list cost?`, "The first 100 records each month are free. Pro is $7 a month ($5 a month billed yearly) for 10,000 exports a month, and a lead you have unlocked is never charged again."],
    ["Where does the data come from, and is it legal to use?", "From openly licensed datasets: Overture Maps (CDLA Permissive 2.0) and All The Places (CC0), merged and scored by LeadVeed. You are responsible for following the contact rules in your country, such as consent rules for email and do-not-call lists."],
    [`Who buys ${c.one} leads?`, `Web design, SEO and marketing agencies, software companies and suppliers that sell to ${many}. ${pitch.need}`],
  ];
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Leads", item: "https://leadveed.com/leads" },
        { "@type": "ListItem", position: 2, name: listTitle(c) },
      ] },
      { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
  const fields = ["Business name and category", "Email address, where listed", "Phone number", "Website, and whether it is a real domain or only a social page",
    "Full address with city, postcode and map position", "Social profiles", "Quality score from 0 to 100", "Website speed (Google PageSpeed) on request"];

  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
        <nav className="text-sm text-ink-500"><Link href="/leads" className="hover:text-ink-900">Leads</Link> / {cap(c.one)} email list</nav>
        <h1 className="mt-3 text-4xl font-extrabold text-ink-950">{listTitle(c)}</h1>
        <p className="mt-4 text-lg leading-8 text-ink-700">{answer}</p>

        {s ? (
          <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {([["Listed worldwide", total], ["With email", nf.format(s.withEmail)], ["With phone", nf.format(s.withPhone)], ["Own website", nf.format(s.realWebsite)]] as const).map(([k, v]) => (
              <div key={k} className="card p-4"><dt className="text-xs uppercase tracking-wider text-ink-500">{k}</dt><dd className="mt-1 text-2xl font-bold text-ink-950">{v}</dd></div>
            ))}
          </dl>
        ) : null}
        {capped ? <p className="mt-2 text-xs text-ink-500">Email, phone and website counts are for the top {nf.format(CAP)} records by quality score.</p> : null}

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={`/search?category=${c.key}&has_email=true`} className="btn-primary px-5 py-3">Search {many} with email <ArrowRight className="h-4 w-4" /></Link>
          <Link href="/login?signup=1" className="btn px-5 py-3 ring-1 ring-ink-200">Get 100 free leads a month</Link>
        </div>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-ink-950">What each {c.one} record includes</h2>
          <ul className="mt-4 grid gap-2 text-ink-700 sm:grid-cols-2">
            {fields.map((f) => <li key={f} className="flex gap-2"><span className="text-brand-600">✓</span>{f}</li>)}
          </ul>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-ink-950">How to build your {c.one} lead list</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-ink-700">
            <li>Create a free account. No card is needed.</li>
            <li>Search for {many} and choose a country or a city.</li>
            <li>Filter: has email, has phone, no website, slow website, minimum quality score, or new in the last 45 days.</li>
            <li>Export the list to CSV or Excel, or save it to a list for your team.</li>
          </ol>
          <p className="mt-4 leading-7 text-ink-700">Selling websites or marketing? {pitch.need} Offer {pitch.offer}.</p>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-ink-950">{cap(c.one)} leads by city</h2>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {SEO_CITIES.map((city) => <Link key={city.slug} href={`/leads/${c.slug}/${city.slug}`} className="rounded-full border border-ink-200 px-3 py-1 text-ink-700 hover:bg-ink-50">{city.name}</Link>)}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-ink-950">Questions</h2>
          {faq.map(([q, a]) => (<div key={q} className="mt-5"><h3 className="font-semibold text-ink-900">{q}</h3><p className="mt-1 text-ink-600">{a}</p></div>))}
        </section>

        <section className="mt-12">
          <h2 className="text-xl font-bold text-ink-950">Other lead lists</h2>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {SEO_CATEGORIES.filter((x) => x.slug !== c.slug).map((o) => <Link key={o.slug} href={`/leads/${o.slug}`} className="rounded-full border border-ink-200 px-3 py-1 text-ink-700 hover:bg-ink-50">{cap(o.one)} email list</Link>)}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
