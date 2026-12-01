import { Header } from "@/components/Header";
import { ResultsSkeleton } from "@/components/ResultsTable";

export default function Loading() {
  return (
    <>
      <Header />
      <main className="mx-auto grid w-full max-w-[1500px] flex-1 gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[280px_1fr] lg:gap-8">
        <div className="space-y-5">
          <div className="skeleton h-11 rounded-xl lg:hidden" />
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="hidden space-y-2 lg:block"><div className="skeleton h-3 w-20" /><div className="skeleton h-10 rounded-xl" /></div>)}
        </div>
        <section className="min-w-0">
          <div className="skeleton mb-5 h-8 w-72" />
          <ResultsSkeleton />
        </section>
      </main>
    </>
  );
}
