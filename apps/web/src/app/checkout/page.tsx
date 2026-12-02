import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Logo } from "@/components/Logo";
import { PaddleCheckout } from "@/components/PaddleCheckout";
import { CHECKOUTS, isCheckout, paddlePriceId } from "@/lib/plans";
import { api, safe } from "@/lib/api";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

type SP = Promise<{ plan?: string }>;

/**
 * Paddle's overlay checkout. This page's URL is the "default payment link" in
 * Paddle -> Checkout -> Checkout settings, so its domain must be approved there.
 */
export default async function Checkout({ searchParams }: { searchParams: SP }) {
  const { plan = "" } = await searchParams;
  if (!isCheckout(plan)) redirect("/pricing");
  const session = await auth();
  const uid = (session?.user as { id?: string } | undefined)?.id;
  if (!uid) redirect(`/login?next=${encodeURIComponent(`/checkout?plan=${plan}`)}`);

  const token = process.env.PADDLE_CLIENT_TOKEN ?? "";
  const details = CHECKOUTS[plan];
  // The Lifetime deal closes once every spot is sold.
  const stock = plan === "lifetime" ? await safe(api<{ left: number }>("/v1/lifetime", { userId: uid })) : null;
  const soldOut = plan === "lifetime" && (!stock || stock.left <= 0);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://leadveed.com";

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col px-6 py-10">
      <Logo />
      <div className="my-auto py-16 text-center">
        <h1 className="text-3xl font-extrabold text-ink-950">{details.label}</h1>
        <p className="mt-2 text-lg font-semibold text-ink-800">{details.price}</p>
        <p className="mt-1 text-ink-500">{details.note} 14-day money-back guarantee.</p>
        {soldOut ? (
          <p className="mt-8 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">All Lifetime spots are taken. Pro is still available at the launch price on the pricing page.</p>
        ) : token && paddlePriceId(plan) ? (
          <PaddleCheckout
            token={token}
            sandbox={process.env.PADDLE_ENV === "sandbox"}
            priceId={paddlePriceId(plan)}
            email={session?.user?.email ?? undefined}
            userId={uid}
            successUrl={`${site}/dashboard?upgraded=1`}
          />
        ) : (
          <p className="mt-8 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">Checkout isn&apos;t switched on yet. Please try again soon.</p>
        )}
        <p className="mt-8 text-xs text-ink-400">Payments are handled by Paddle, our merchant of record. Your order is with Paddle.com, which also handles tax and invoices.</p>
      </div>
    </main>
  );
}
