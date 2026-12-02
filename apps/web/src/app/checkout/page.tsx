import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { CHECKOUTS, isCheckout } from "@/lib/plans";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

type SP = Promise<{ plan?: string; state?: string }>;

/**
 * Shown only when the hosted checkout can't open (/api/checkout normally sends buyers straight to Whop).
 */
export default async function Checkout({ searchParams }: { searchParams: SP }) {
  const { plan = "", state = "" } = await searchParams;
  if (!isCheckout(plan)) redirect("/pricing");
  const details = CHECKOUTS[plan];
  const soldOut = state === "sold_out";

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col px-6 py-10">
      <Logo />
      <div className="my-auto py-16 text-center">
        <h1 className="text-3xl font-extrabold text-ink-950">{details.label}</h1>
        <p className="mt-2 text-lg font-semibold text-ink-800">{details.price}</p>
        <p className="mt-1 text-ink-500">{details.note} 14-day money-back guarantee.</p>
        {soldOut ? (
          <p className="mt-8 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">All Lifetime spots are taken. Pro is still available at the launch price on the pricing page.</p>
        ) : state === "unavailable" ? (
          <p className="mt-8 text-sm text-ink-600">
            Checkout is paused for a moment. Please try again later, or email{" "}
            <a className="font-semibold text-brand-700 underline" href="mailto:hello@leadveed.com">hello@leadveed.com</a> and we&apos;ll get you sorted.
          </p>
        ) : (
          <a href={`/api/checkout?plan=${plan}`} className="btn-primary mt-8 inline-block px-8 py-3">Continue to secure checkout</a>
        )}
        <p className="mt-8 text-xs text-ink-400">Payments are processed securely by Whop. <Link className="underline" href="/pricing">Back to pricing</Link></p>
      </div>
    </main>
  );
}
