import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { COMPARISONS, findComparison } from "@/lib/compare";

type P = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return COMPARISONS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = findComparison((await params).slug);
  if (!c) return {};
  return { title: c.title, description: c.description, alternates: { canonical: `/compare/${c.slug}` } };
}

export default async function Compare({ params }: P) {
  const c = findComparison((await params).slug);
  if (!c) notFound();
  const ld = {
    "@context": "https://schema.org", "@type": "Article", headline: c.title, description: c.description,
    author: { "@type": "Organization", name: "LeadVeed", url: "https://leadveed.com" },
    publisher: { "@type": "Organization", name: "LeadVeed" }, dateModified: c.updated,
  };
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
        <h1 className="text-4xl font-extrabold text-ink-950">{c.title}</h1>
        <p className="mt-2 text-sm text-ink-500">Updated {new Date(`${c.updated}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</p>
        <p className="mt-5 text-lg leading-8 text-ink-700">{c.answer}</p>
        <h2 className="mt-10 text-2xl font-bold text-ink-950">Side by side</h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-ink-100">
          <table className="w-full text-left text-sm">
            <thead className="bg-ink-50 text-ink-700"><tr><th className="px-4 py-3"></th><th className="px-4 py-3">{c.them}</th><th className="px-4 py-3">LeadVeed</th></tr></thead>
            <tbody className="divide-y divide-ink-100">
              {c.rows.map(([k, a, b]) => <tr key={k}><th className="px-4 py-3 font-medium text-ink-900">{k}</th><td className="px-4 py-3 text-ink-600">{a}</td><td className="px-4 py-3 text-ink-900">{b}</td></tr>)}
            </tbody>
          </table>
        </div>
        <h2 className="mt-10 text-2xl font-bold text-ink-950">When to choose {c.them}</h2>
        <ul className="mt-3 list-disc pl-6 text-ink-700">{c.whenThem.map((x) => <li key={x}>{x}</li>)}</ul>
        <h2 className="mt-8 text-2xl font-bold text-ink-950">When to choose LeadVeed</h2>
        <ul className="mt-3 list-disc pl-6 text-ink-700">{c.whenUs.map((x) => <li key={x}>{x}</li>)}</ul>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/login?signup=1" className="btn-primary px-5 py-3">Get 100 free leads a month</Link>
          <Link href="/leads" className="btn px-5 py-3 ring-1 ring-ink-200">Browse leads by city</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
