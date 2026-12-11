import Link from "next/link";
import { Logo } from "./Logo";
import { CookieSettingsLink } from "./Analytics";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-ink-100 bg-ink-50/60">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-6 text-ink-500">
            B2B leads built from open, licensed business data, merged, de-duplicated and scored so you spend time selling, not cleaning lists.
          </p>
          <a
            href="https://www.saashub.com/leadveed?utm_source=badge&utm_campaign=badge&utm_content=leadveed&badge_variant=neutral&badge_kind=approved"
            target="_blank"
            rel="noopener"
            className="mt-5 inline-block"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://cdn-b.saashub.com/img/badges/approved-neutral.png?v=1"
              alt="LeadVeed on SaaSHub"
              width={150}
              loading="lazy"
              style={{ maxWidth: 150, height: "auto" }}
            />
          </a>
        </div>
        <FooterCol title="Product" links={[["Search leads", "/search"], ["Email lists and leads", "/leads"], ["Business databases", "/business-database"], ["Guides", "/guides"], ["MCP server for AI", "/mcp"], ["Pricing", "/pricing"], ["LeadVeed vs Apollo", "/compare/leadveed-vs-apollo"], ["vs Google Maps scraping", "/compare/leadveed-vs-google-maps-scraping"], ["Frontage Leads alternative", "/compare/frontage-leads-alternative"], ["Dashboard", "/dashboard"], ["Contact us", "/contact"]]} />
        <FooterCol title="Data" links={[["Data sources and licences", "/data-licensing"], ["Remove my data", "/remove-my-data"], ["Data quality score", "/data-licensing#quality"]]} />
        <FooterCol title="Legal" links={[["Privacy policy", "/privacy"], ["Terms of service", "/terms"], ["Refund policy", "/refunds"]]} />
      </div>
      <div className="border-t border-ink-100">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs leading-5 text-ink-500 sm:px-6 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} LeadVeed. All rights reserved. Contact: <a className="underline decoration-ink-300 underline-offset-2 hover:text-ink-800" href="mailto:hello@leadveed.com">hello@leadveed.com</a>
            <CookieSettingsLink className="ml-3 underline decoration-ink-300 underline-offset-2 hover:text-ink-800" /></p>
          <p>
            Contains data from{" "}
            <a className="underline decoration-ink-300 underline-offset-2 hover:text-ink-800" href="https://overturemaps.org" target="_blank" rel="noreferrer">Overture Maps Foundation</a>{" "}
            (<a className="underline decoration-ink-300 underline-offset-2 hover:text-ink-800" href="https://cdla.dev/permissive-2-0/" target="_blank" rel="noreferrer">CDLA Permissive 2.0</a>)
            {" "}and{" "}
            <a className="underline decoration-ink-300 underline-offset-2 hover:text-ink-800" href="https://www.alltheplaces.xyz" target="_blank" rel="noreferrer">All The Places</a>{" "}
            (<a className="underline decoration-ink-300 underline-offset-2 hover:text-ink-800" href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">CC0</a>).{" "}
            <Link href="/data-licensing" className="underline decoration-ink-300 underline-offset-2 hover:text-ink-800">Details</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-ink-900">{title}</h3>
      <ul className="mt-4 space-y-2.5 text-sm">
        {links.map(([label, href]) => (
          <li key={href}><Link href={href} className="text-ink-500 hover:text-ink-900">{label}</Link></li>
        ))}
      </ul>
    </div>
  );
}
