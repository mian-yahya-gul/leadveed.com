import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Refund policy", description: "LeadVeed refund policy: a 14-day refund on every paid plan, how to ask for one, and what happens to your credits and exports.", alternates: { canonical: "/refunds" } };

export default function Refunds() {
  return (
    <LegalPage eyebrow="Legal" title="Refund policy" updated="2 December 2026">
      <p>We want you to be happy with LeadVeed. If you&apos;re not, this is how refunds and cancellations work.</p>
      <h2>14-day refunds</h2>
      <p>If you&apos;re not satisfied, ask for a refund within 14 days of a payment and we&apos;ll refund that payment in full, whether it was your first month, a renewal, a yearly payment or the one-time Lifetime payment. Credits added by a refunded payment are removed from your account.</p>
      <h2>Cancelling</h2>
      <p>You can cancel your subscription at any time from the Billing link on your dashboard. You keep your plan and credits until the end of the period you&apos;ve paid for, and you won&apos;t be charged again.</p>
      <h2>How to ask</h2>
      <p>Email <a href="mailto:hello@leadveed.com">hello@leadveed.com</a> from the address on your account, or reply to your receipt, and we will refund the payment through Whop.</p>
      <h2>Who processes payments</h2>
      <p>Payments are processed by Whop (whop.com). Refunds go back to the card or payment method you paid with; your bank may take a few days to show it. See also our <Link href="/terms">terms of service</Link>.</p>
    </LegalPage>
  );
}
