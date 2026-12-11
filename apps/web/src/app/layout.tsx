import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import { Suspense } from "react";
import { SITE_URL } from "@/lib/format";
import { Analytics } from "@/components/Analytics";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"], display: "swap", weight: ["500", "600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "LeadVeed: B2B lead lists and local business database", template: "%s · LeadVeed" },
  description:
    "B2B lead database for agencies and sales teams. Build lead lists of 80M local businesses by category and city, with phones and quality scores. 100 free/month.",
  keywords: ["B2B leads", "local business leads", "lead generation", "business database", "leads without website", "phone number leads", "Google Maps alternative leads"],
  openGraph: { siteName: "LeadVeed", type: "website", url: "/" },
  verification: { other: { "msvalidate.01": "8CDA8512E9CA7077E54AC8E521CD3E83" } },
  robots: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" },
  twitter: { card: "summary_large_image" },
};

/** Structured data so search engines and AI answer engines can describe LeadVeed accurately. */
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: "LeadVeed", url: SITE_URL, logo: `${SITE_URL}/icon.svg`,
      email: "hello@leadveed.com", sameAs: ["https://www.saashub.com/leadveed"], contactPoint: { "@type": "ContactPoint", email: "hello@leadveed.com", contactType: "customer support" } },
    { "@type": "WebSite", "@id": `${SITE_URL}/#site`, name: "LeadVeed", url: SITE_URL, publisher: { "@id": `${SITE_URL}/#org` } },
    { "@type": "SoftwareApplication", name: "LeadVeed", applicationCategory: "BusinessApplication", operatingSystem: "Web", url: SITE_URL,
      description: "B2B lead database of 80 million local businesses in 256 countries. Search by category and city, filter businesses with no website or a slow one, and export leads with phone numbers, websites and quality scores.",
      offers: [
        { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
        { "@type": "Offer", name: "Pro", price: "7", priceCurrency: "USD" },
        { "@type": "Offer", name: "Agency", price: "29", priceCurrency: "USD" },
        { "@type": "Offer", name: "Lifetime", price: "49", priceCurrency: "USD" },
      ] },
  ],
};

export const viewport: Viewport = { themeColor: "#07081a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        {children}
        <Suspense fallback={null}><Analytics /></Suspense>
      </body>
    </html>
  );
}
