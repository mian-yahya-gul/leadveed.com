import { Header } from "@/components/Header";

export default function Loading() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6" aria-busy="true" aria-label="Loading lead">
        <div className="skeleton h-4 w-56" />
        <div className="skeleton mt-6 h-6 w-28 rounded-full" />
        <div className="skeleton mt-4 h-10 w-2/3" />
        <div className="skeleton mt-3 h-4 w-1/2" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="space-y-6"><div className="skeleton h-64 rounded-2xl" /><div className="skeleton h-80 rounded-2xl" /></div>
          <div className="space-y-6"><div className="skeleton h-96 rounded-2xl" /><div className="skeleton h-32 rounded-2xl" /></div>
        </div>
      </main>
    </>
  );
}
