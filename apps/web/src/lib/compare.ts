/** Comparison pages. Keep claims factual and about public, stable product traits; no competitor prices. */
export interface Comparison {
  slug: string; them: string; title: string; description: string; answer: string;
  rows: [string, string, string][]; whenThem: string[]; whenUs: string[];
}

export const COMPARISONS: Comparison[] = [
  {
    slug: "leadveed-vs-apollo",
    them: "Apollo.io",
    title: "Apollo.io alternative for local business leads: LeadVeed vs Apollo",
    description: "Apollo.io is built for contacts at companies (names, job titles, work emails). LeadVeed is built for local businesses: phones, websites, no-website and slow-website filters, flat pricing from $5 a month.",
    answer: "Choose Apollo.io when you sell to people at mid-size and large companies and need names, job titles and work emails. Choose LeadVeed when you sell to local businesses such as clinics, restaurants, salons and shops, and want their phone numbers, websites, and filters for businesses with no website or a slow one.",
    rows: [
      ["Best for", "B2B sales to people at companies", "Selling to local businesses"],
      ["What a record is", "A person (contact) at a company", "A business location"],
      ["Coverage of small local businesses", "Limited; focused on companies with an online footprint", "About 80 million businesses in 256 countries"],
      ["Businesses with no website", "Not a core filter", "One-click filter"],
      ["Website speed (PageSpeed) per lead", "No", "Yes"],
      ["Data quality score per lead", "Not shown per lead", "0-100 score with breakdown"],
      ["Pricing model", "Per user (seat)", "Per records, not seats. Free 100 a month; Pro from $5 a month"],
      ["Data source", "Proprietary database", "Open data: Overture Maps and All The Places"],
    ],
    whenThem: ["You need decision makers' names, titles and work emails.", "You run multi-step email sequences inside the same tool."],
    whenUs: ["You sell websites, SEO, marketing or services to local businesses.", "You want leads with phone numbers and no website, in any city.", "You want low, flat pricing without per-seat fees."],
  },
  {
    slug: "leadveed-vs-google-maps-scraping",
    them: "Google Maps scraping",
    title: "LeadVeed vs scraping Google Maps for leads",
    description: "Scraping Google Maps breaks Google's terms, breaks often and returns raw rows. LeadVeed gives licensed, deduplicated local business leads with phones, websites, quality scores and PageSpeed results.",
    answer: "Scraping Google Maps can return a lot of rows, but it goes against Google's terms of service, the scrapers break when Google changes its pages, and you get raw unscored data. LeadVeed uses openly licensed data, merges duplicates, scores every lead from 0 to 100 and checks website speed, so you can export only the leads worth calling.",
    rows: [
      ["Allowed by the data source's terms", "No, Google's terms forbid scraping", "Yes, open licences (CDLA Permissive 2.0, CC0)"],
      ["Setup", "Scraper tools, proxies, maintenance", "Search in the browser and export"],
      ["Duplicates", "Common across searches", "Merged across sources"],
      ["Quality score per lead", "No", "0-100 score"],
      ["No-website and slow-website filters", "Manual", "Built in"],
      ["Removal requests from businesses", "Your responsibility", "Handled through our Remove my data page"],
      ["Cost", "Tool fees plus proxies and time", "Free 100 leads a month; Pro from $5 a month"],
    ],
    whenThem: ["You need Google reviews and ratings specifically, and accept the terms risk."],
    whenUs: ["You want leads you can use without breaking a platform's terms.", "You want clean, scored lists in minutes instead of maintaining scrapers."],
  },
];

export const findComparison = (s: string) => COMPARISONS.find((c) => c.slug === s);
