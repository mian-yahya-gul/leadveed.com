/** Comparison pages. Keep claims factual and about public, stable product traits; no competitor prices. */
export interface Comparison {
  slug: string; them: string; title: string; description: string; answer: string;
  rows: [string, string, string][]; whenThem: string[]; whenUs: string[];
  /** ISO date the facts were last checked. */
  updated: string;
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
    updated: "2026-12-04",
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
    updated: "2026-12-04",
  },
  {
    slug: "frontage-leads-alternative",
    them: "Frontage Leads",
    title: "Frontage Leads alternative: LeadVeed vs Frontage Leads",
    description: "LeadVeed and Frontage Leads both build local business leads from open data. LeadVeed's free plan covers every country, and each lead has a 0-100 quality score, a detail page and multi-source checks.",
    answer: "Frontage Leads and LeadVeed are close: both turn open map data (Overture Maps and All The Places) into local business leads with phones, websites and website audits. Pick LeadVeed if you want the free plan in every country instead of one, a 0 to 100 quality score with a breakdown on every lead, leads confirmed by two or more sources, and a detail page with a map for each business.",
    rows: [
      ["Data sources", "Overture Maps and All The Places", "Overture Maps and All The Places, merged and deduplicated"],
      ["Businesses listed", "About 74 million in 259 countries (their figure, December 2026)", "About 80 million in 256 countries"],
      ["Free plan", "100 records a month in one country", "100 records a month in every country, no card"],
      ["Quality score per lead", "Confidence filter", "0-100 score with a breakdown"],
      ["Confirmed by 2+ sources", "Not shown", "Shown per lead"],
      ["Lead detail page with map", "No", "Yes"],
      ["New businesses (last 45 days) filter", "No", "Yes"],
      ["Website speed audits, CSV and Excel export, API", "Yes", "Yes"],
    ],
    whenThem: ["You already use it and only need one country.", "Your team has workflows built around its exports."],
    whenUs: ["You want to try several countries on the free plan.", "You want to see why a lead is good before you pay for it.", "You want newly opened businesses before your competitors find them."],
    updated: "2026-12-11",
  },
  {
    slug: "d7-lead-finder-alternative",
    them: "D7 Lead Finder",
    title: "D7 Lead Finder alternative: LeadVeed vs D7 Lead Finder",
    description: "D7 Lead Finder runs keyword and location searches and limits how many you can run. LeadVeed is a ready database of 80M local businesses with filters for no website, email and quality, and pricing per record.",
    answer: "D7 Lead Finder finds businesses one keyword and location at a time, and plans limit how many searches you can run. LeadVeed is an already-built database of about 80 million local businesses, so you can filter a whole country or city at once by category, email, phone, no website, website speed and quality score, and pay only for the records you export.",
    rows: [
      ["How you find leads", "Search by keyword and location", "Filter a prebuilt database of 80M businesses"],
      ["Limits", "Searches per plan", "Records exported per month"],
      ["Businesses with no website", "Not a core filter", "One-click filter"],
      ["Quality score per lead", "No", "0-100 score with a breakdown"],
      ["Website speed (PageSpeed) per lead", "No", "Yes"],
      ["Free plan", "See their site", "100 records a month, every country"],
    ],
    whenThem: ["You mainly need emails and social profiles scraped from business websites for niche keywords."],
    whenUs: ["You want whole categories in a city or country in one export.", "You sell websites or marketing and want businesses with no website or a slow one.", "You want to skip weak leads using a quality score."],
    updated: "2026-12-11",
  },
  {
    slug: "outscraper-alternative",
    them: "Outscraper",
    title: "Outscraper alternative for lead lists: LeadVeed vs Outscraper",
    description: "Outscraper pulls data from Google Maps on demand and bills per result. LeadVeed is a licensed, deduplicated database of 80M local businesses with quality scores and no-website filters.",
    answer: "Outscraper is a scraping service: it pulls places from Google Maps when you run a task and bills per result, which suits you if you need Google ratings and reviews. LeadVeed is a ready database built from openly licensed data, deduplicated and scored, so you get a clean lead list in seconds without running scraping jobs or paying for duplicates.",
    rows: [
      ["What it is", "Scraping service for Google Maps and other sites", "Lead database of local businesses"],
      ["Data source", "Google Maps and other sites", "Open data: Overture Maps (CDLA Permissive 2.0) and All The Places (CC0)"],
      ["Google ratings and reviews", "Yes", "No"],
      ["Duplicates across searches", "Your job to clean", "Merged across sources"],
      ["Quality score per lead", "No", "0-100 score"],
      ["No-website and slow-website filters", "Filter after export", "Built in"],
      ["Pricing model", "Pay per result", "Free 100 a month; Pro from $5 a month for 10,000 exports"],
    ],
    whenThem: ["You need Google review text, ratings or photos.", "You scrape other sites besides maps."],
    whenUs: ["You want a clean, licensed lead list without running scraping jobs.", "You want flat monthly pricing with a quality score on every lead."],
    updated: "2026-12-11",
  },
];

export const findComparison = (s: string) => COMPARISONS.find((c) => c.slug === s);
