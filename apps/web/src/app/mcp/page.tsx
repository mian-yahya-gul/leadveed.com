import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";

const URL = "https://api.leadveed.com/mcp";

export const metadata: Metadata = {
  title: "LeadVeed MCP server: B2B leads in Claude, Cursor and VS Code",
  description: "Connect AI assistants to 80M local business leads. The LeadVeed MCP server searches, unlocks and exports leads with phones and emails. Free API key, 100 leads a month.",
  alternates: { canonical: "/mcp" },
};

const TOOLS: [string, string][] = [
  ["search_leads", "Search businesses by keyword, country, city and category, with filters for phone, email, website, no website, slow website, quality score and new businesses."],
  ["get_lead", "Full details of one lead, with its quality breakdown and website audit."],
  ["unlock_leads", "Reveal phone, email and website for up to 100 leads (1 credit per new lead)."],
  ["export_leads", "Export the top results of a search as CSV, up to 1,000 rows, with a free cost preview."],
  ["run_website_audits", "Score the websites in a search with Google PageSpeed, to find slow sites to pitch."],
  ["audit_status", "Check a batch of website audits."],
  ["suggest", "Find category keys and city names to use in filters."],
  ["account", "Your plan, credits left and audit allowance."],
];

const FAQ: [string, string][] = [
  ["What is the LeadVeed MCP server?", "It is a remote Model Context Protocol server at api.leadveed.com/mcp. It lets AI assistants such as Claude Code, Cursor and VS Code search LeadVeed's database of 80 million local businesses in 256 countries and export lead lists with phones, emails and websites."],
  ["Is it free?", "Yes. Create a free LeadVeed account and an API key; the free plan includes 100 records a month in every country. Paid plans raise the monthly limit, and the same limits apply in the MCP server as on the website."],
  ["How does authentication work?", "Send your API key in the Authorization header as Bearer followed by the key. Create and revoke keys on your account page."],
  ["Which transport does it use?", "Streamable HTTP with JSON responses, stateless. It supports MCP protocol versions 2025-06-18, 2025-03-26 and 2024-11-05."],
  ["Where does the data come from?", "From open datasets that allow commercial use: Overture Maps places and All The Places, merged, de-duplicated and scored from 0 to 100."],
];

export default function McpPage() {
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "SoftwareApplication", name: "LeadVeed MCP server", applicationCategory: "BusinessApplication", operatingSystem: "Any (remote MCP server)", url: "https://leadveed.com/mcp",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Free plan: 100 records a month" } },
      { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
  const code = "block overflow-x-auto whitespace-pre rounded-xl bg-ink-950 p-4 text-sm text-ink-50";
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
        <h1 className="text-4xl font-extrabold text-ink-950">LeadVeed MCP server: B2B leads inside your AI assistant</h1>
        <p className="mt-4 text-lg leading-8 text-ink-700">
          The LeadVeed MCP server lets Claude, Cursor, VS Code and other MCP clients search 80 million local businesses in 256 countries and export lead lists with phones, emails and websites.
          Ask in plain words, for example &ldquo;find 200 dentists in Dubai with no website and export them&rdquo;. It is free to start with 100 records a month.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/login?signup=1" className="btn-primary px-5 py-3">Get a free API key <ArrowRight className="h-4 w-4" /></Link>
          <Link href="/account" className="btn px-5 py-3 ring-1 ring-ink-200">Manage API keys</Link>
        </div>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-ink-950">Connect it</h2>
          <p className="mt-2 text-ink-700">Endpoint: <code className="rounded bg-ink-100 px-1.5 py-0.5">{URL}</code>. Replace <code className="rounded bg-ink-100 px-1.5 py-0.5">lvk_your_key</code> with a key from your account page.</p>
          <h3 className="mt-6 font-semibold text-ink-900">Claude Code</h3>
          <code className={code}>{`claude mcp add --transport http leadveed ${URL} --header "Authorization: Bearer lvk_your_key"`}</code>
          <h3 className="mt-6 font-semibold text-ink-900">Cursor, Windsurf and other apps (mcp.json)</h3>
          <code className={code}>{JSON.stringify({ mcpServers: { leadveed: { url: URL, headers: { Authorization: "Bearer lvk_your_key" } } } }, null, 2)}</code>
          <h3 className="mt-6 font-semibold text-ink-900">VS Code (.vscode/mcp.json)</h3>
          <code className={code}>{JSON.stringify({ servers: { leadveed: { type: "http", url: URL, headers: { Authorization: "Bearer lvk_your_key" } } } }, null, 2)}</code>
          <h3 className="mt-6 font-semibold text-ink-900">Claude Desktop (through mcp-remote)</h3>
          <code className={code}>{JSON.stringify({ mcpServers: { leadveed: { command: "npx", args: ["-y", "mcp-remote", URL, "--header", "Authorization: Bearer lvk_your_key"] } } }, null, 2)}</code>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-ink-950">Tools</h2>
          <dl className="mt-4 space-y-3">
            {TOOLS.map(([n, d]) => (<div key={n}><dt className="font-mono text-sm font-semibold text-ink-900">{n}</dt><dd className="text-ink-600">{d}</dd></div>))}
          </dl>
          <p className="mt-4 text-ink-700">Every tool uses the same rules as the website, so plan limits and credits are the same. Unlocking a lead you unlocked before is free.</p>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-ink-950">Questions</h2>
          {FAQ.map(([q, a]) => (<div key={q} className="mt-5"><h3 className="font-semibold text-ink-900">{q}</h3><p className="mt-1 text-ink-600">{a}</p></div>))}
        </section>
        <p className="mt-12 text-sm text-ink-500">Also listed in the official MCP Registry as <code>com.leadveed/leads</code>. See <Link href="/leads" className="underline">lead lists by business type</Link> and <Link href="/pricing" className="underline">pricing</Link>.</p>
      </main>
      <Footer />
    </>
  );
}
