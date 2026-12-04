import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Contact", description: "Contact LeadVeed: questions about leads, billing, refunds or data removal. Email hello@leadveed.com and get a reply within one business day.", alternates: { canonical: "/contact" } };

export default function Contact() {
  return (
    <LegalPage eyebrow="Company" title="Contact us" updated="2 December 2026">
      <p>We&apos;re a small team and we read every message. Email us and we&apos;ll usually reply within one business day.</p>
      <h2>Sales, support and billing</h2>
      <p><a href="mailto:hello@leadveed.com">hello@leadveed.com</a></p>
      <h2>Privacy and data requests</h2>
      <p><a href="mailto:privacy@leadveed.com">privacy@leadveed.com</a>, or use the <Link href="/remove-my-data">remove my data</Link> form.</p>
      <h2>Refunds</h2>
      <p>See our <Link href="/refunds">refund policy</Link>. Payments are processed by Whop. You can manage or cancel a subscription from your Whop orders page, linked from your account.</p>
    </LegalPage>
  );
}
