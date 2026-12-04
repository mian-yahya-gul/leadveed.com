import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of service", description: "The terms for using LeadVeed: accounts, plans, fair use of exported leads, anti-spam rules and how billing through Whop works.", alternates: { canonical: "/terms" } };

export default function Terms() {
  return (
    <LegalPage eyebrow="Legal" title="Terms of service" updated="2 December 2026">
      <p>These terms govern your use of LeadVeed. By creating an account you agree to them.</p>
      <h2>1. The service</h2>
      <p>LeadVeed lets you search a database of businesses and unlock their contact details using credits. Data comes from open sources and is provided as is; we work hard on accuracy but can&apos;t guarantee every record is current.</p>
      <h2>2. Credits and plans</h2>
      <ul>
        <li>One credit unlocks one business for your account. Leads you have unlocked can be viewed and exported again at no cost.</li>
        <li>Free accounts receive 100 credits a month (topped back up to 100 once a month) and can search every country. Paid plans add credits each month, including yearly Pro and Lifetime; unused paid credits roll over one month, up to twice the monthly allowance. Website audits have their own monthly allowance, which does not roll over.</li>
        <li>Prices: Pro is $7 a month or $60 a year, Agency is $29 a month, and Lifetime is a one-time $49 payment. These are launch prices; the regular prices are $12 a month for Pro and $49 a month for Agency. If you subscribe at a launch price, you keep it for as long as your subscription stays active.</li>
        <li>Agency includes unlimited records under fair use, which is 100,000 records a month. Contact us if you need more.</li>
        <li>Lifetime is a one-time payment for Pro-level access (10,000 credits a month) for as long as LeadVeed operates, without renewals. It is limited to the first 200 buyers, is for one account, and can&apos;t be transferred.</li>
        <li>Subscriptions renew automatically until cancelled. You can cancel any time and keep your plan until the end of the paid period.</li>
        <li>Credits have no cash value and can&apos;t be transferred.</li>
        <li>Payments are processed by Whop (whop.com). Your card details go to Whop, never to us. You can manage or cancel a subscription from your Whop orders page.</li>
        <li>You can get a full refund within 14 days of any payment. See our <Link href="/refunds">refund policy</Link>.</li>
      </ul>
      <h2>3. Acceptable use</h2>
      <ul>
        <li>Use the data for legitimate business-to-business purposes only.</li>
        <li>Follow the laws that apply to your outreach, including anti-spam, telemarketing and data protection laws, consent requirements and do-not-call lists.</li>
        <li>Don&apos;t resell or republish the database as a competing product, and don&apos;t scrape LeadVeed or try to bypass credits or rate limits.</li>
        <li>Keep the source attribution described on our <Link href="/data-licensing">data licensing page</Link> when you redistribute data.</li>
      </ul>
      <h2>4. Accounts</h2>
      <p>You&apos;re responsible for activity on your account. We may suspend accounts that break these terms, with a refund of unused paid credits where the law requires it.</p>
      <h2>5. Liability</h2>
      <p>To the extent the law allows, LeadVeed isn&apos;t liable for indirect or consequential losses, and our total liability is limited to the amount you paid us in the 12 months before the claim.</p>
      <h2>6. Changes</h2>
      <p>We may update these terms and will tell you by email about material changes at least 14 days before they apply.</p>
      <h2>7. Contact</h2>
      <p><a href="mailto:hello@leadveed.com">hello@leadveed.com</a></p>
    </LegalPage>
  );
}
