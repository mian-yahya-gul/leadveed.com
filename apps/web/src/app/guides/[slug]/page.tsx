import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { findGuide, GUIDES } from "@/lib/guides";

type P = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const g = findGuide((await params).slug);
  if (!g) return {};
  return { title: g.title, description: g.description, alternates: { canonical: `/guides/${g.slug}` } };
}

export default async function GuidePage({ params }: P) {
  const g = findGuide((await params).slug);
  if (!g) notFound();
  const ld = {
    "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.description,
    author: { "@type": "Organization", name: "LeadVeed", url: "https://leadveed.com" },
    publisher: { "@type": "Organization", name: "LeadVeed" }, dateModified: g.updated,
  };
  const updated = new Date(g.updated).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
        <nav className="text-sm text-ink-500"><Link href="/guides" className="hover:text-ink-900">Guides</Link></nav>
        <h1 className="mt-3 text-4xl font-extrabold text-ink-950">{g.title}</h1>
        <p className="mt-2 text-sm text-ink-500">Updated {updated}</p>
        <p className="mt-5 text-lg leading-8 text-ink-700">{g.intro}</p>
        {g.sections.map((s) => (
          <section key={s.heading} className="mt-10">
            <h2 className="text-2xl font-bold text-ink-950">{s.heading}</h2>
            {s.paragraphs?.map((p) => <p key={p} className="mt-3 leading-7 text-ink-700">{p}</p>)}
            {s.steps ? <ol className="mt-3 list-decimal pl-6 leading-7 text-ink-700">{s.steps.map((x) => <li key={x}>{x}</li>)}</ol> : null}
          </section>
        ))}
        <section className="mt-12">
          <h2 className="text-xl font-bold text-ink-950">Next</h2>
          <ul className="mt-3 list-disc pl-6 text-ink-700">{g.links.map(([label, href]) => <li key={href}><Link href={href} className="underline underline-offset-2">{label}</Link></li>)}</ul>
        </section>
        <div className="mt-10"><Link href="/login?signup=1" className="btn-primary px-5 py-3">Get 100 free leads a month</Link></div>
      </main>
      <Footer />
    </>
  );
}
