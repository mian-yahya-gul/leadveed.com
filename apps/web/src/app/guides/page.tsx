import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { GUIDES } from "@/lib/guides";

export const metadata: Metadata = {
  title: "Guides to finding local business clients",
  description: "Practical guides for freelancers and agencies: how to find web design clients, what to say on the first call, and where to start in your city.",
  alternates: { canonical: "/guides" },
};

export default function GuidesHub() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6">
        <h1 className="text-4xl font-extrabold text-ink-950">Guides to finding local business clients</h1>
        <ul className="mt-8 space-y-6">
          {GUIDES.map((g) => (
            <li key={g.slug} className="card p-5">
              <h2 className="text-xl font-bold text-ink-950"><Link href={`/guides/${g.slug}`} className="hover:underline">{g.title}</Link></h2>
              <p className="mt-2 text-ink-600">{g.description}</p>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </>
  );
}
