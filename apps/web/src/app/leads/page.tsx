import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SEO_CATEGORIES, SEO_CITIES } from "@/lib/seo-pages";

export const metadata: Metadata = {
  title: "Email lists and lead lists by business type and city",
  description: "Lead lists of dentists, restaurants, salons, gyms, hotels and more in Lahore, Karachi, Dubai, London, New York and other cities, with counts of businesses that have no website.",
  alternates: { canonical: "/leads" },
};

export default function LeadsHub() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6">
        <h1 className="text-4xl font-extrabold text-ink-950">Email lists and lead lists by business type and city</h1>
        <p className="mt-4 text-lg text-ink-700">Pick a business type and a city to see how many are listed, how many have no website, and a sample of the leads.</p>
        {SEO_CATEGORIES.map((c) => (
          <section key={c.slug} className="mt-10">
            <h2 className="text-xl font-bold text-ink-950"><Link href={`/leads/${c.slug}`} className="hover:text-brand-700">{c.many}: email list and leads</Link></h2>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {SEO_CITIES.map((city) => <Link key={city.slug} href={`/leads/${c.slug}/${city.slug}`} className="rounded-full border border-ink-200 px-3 py-1 text-ink-700 hover:bg-ink-50">{c.one} leads in {city.name}</Link>)}
            </div>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
