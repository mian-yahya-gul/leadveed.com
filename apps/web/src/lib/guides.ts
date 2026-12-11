/** Articles written for the people who buy leads. Plain data, so adding one is just adding an entry. */
export interface Guide {
  slug: string; title: string; description: string; intro: string; updated: string;
  sections: { heading: string; paragraphs?: string[]; steps?: string[] }[];
  links: [string, string][];
}

export const GUIDES: Guide[] = [
  {
    slug: "how-to-find-web-design-clients",
    title: "How to find web design clients: start with businesses that have no website",
    description: "A practical way to find web design clients: pick one niche and city, list the businesses with no website, and contact them with something specific.",
    intro: "The easiest web design client to talk to is a business that is already trading but has no website. You don't have to argue that their current site is bad. You only have to show what they are missing.",
    updated: "2026-12-10",
    sections: [
      { heading: "1. Pick one type of business and one city", paragraphs: ["A narrow list is easier to sell to. Once you have built a site for one dentist, the second dentist can see exactly what they would get, and you can reuse most of your work."] },
      { heading: "2. Build a list of businesses with no website", paragraphs: ["Search by category and city, then keep only the businesses with no website. Businesses that only have a Facebook or Instagram page are worth a second list: they already care about being found online."], steps: ["Choose the category and city.", "Turn on the no-website filter.", "Keep the records that have a phone number or email.", "Export the list and add a column for what happened on each contact."] },
      { heading: "3. Check each business before you contact it", paragraphs: ["Spend two minutes searching the name. Confirm it is still open and really has no site. Note one detail you can mention, such as its area, its main service or its social page."] },
      { heading: "4. Show something instead of describing it", paragraphs: ["Make one sample home page for your chosen niche. Put the business's name on it and send a screenshot. A picture of their own site gets more replies than a list of your services."] },
      { heading: "5. Follow up", paragraphs: ["Most owners are busy when you first reach them. Follow up twice over the next two weeks, then stop. If someone asks not to be contacted, remove them from your list."] },
    ],
    links: [["Dentists in Dubai without a website", "/leads/dentists/dubai"], ["Restaurants in London without a website", "/leads/restaurants/london"], ["All cities and categories", "/leads"]],
  },
  {
    slug: "web-design-clients-in-dubai",
    title: "How to find web design clients in Dubai",
    description: "How freelancers and agencies can find web design clients in Dubai: which businesses to target, how to build a list of those with no website, and how to approach them.",
    intro: "Dubai has a very large number of small businesses, and some of them still run on a phone number and a social page. Those are your best starting point.",
    updated: "2026-12-10",
    sections: [
      { heading: "Choose a niche where a website brings bookings", paragraphs: ["Clinics, salons, gyms and contractors all depend on people checking them out before they call or visit. That makes the value of a website easy to explain."] },
      { heading: "List the businesses with no website", paragraphs: ["Open the Dubai page for your niche to see how many are listed and how many have no website. Export the ones with a phone number, then check each before you contact it."] },
      { heading: "Approach them politely and specifically", paragraphs: ["Say who you are, mention the business by name, and show one sample page. Offer the site in English and Arabic if you can deliver both. The UAE regulates telemarketing, so check the current rules before you call."] },
      { heading: "Make the first offer small", paragraphs: ["A one-page site with a map, services and a WhatsApp button is easy to say yes to. Larger work can follow once they have seen enquiries come in."] },
    ],
    links: [["Dentists in Dubai without a website", "/leads/dentists/dubai"], ["Beauty salons in Dubai without a website", "/leads/beauty-salons/dubai"], ["Gyms in Dubai without a website", "/leads/gyms/dubai"], ["Contractors in Dubai without a website", "/leads/contractors/dubai"]],
  },
  {
    slug: "cold-call-script-for-businesses-without-a-website",
    title: "A cold call script for businesses without a website",
    description: "A short, honest phone script for selling a website to a local business, with answers to the most common objections.",
    intro: "Keep the first call under two minutes. The goal is not to sell a website on the phone. It is to get permission to send an example.",
    updated: "2026-12-10",
    sections: [
      { heading: "Opening", paragraphs: ["“Hi, is this [business name]? My name is [your name] and I build websites for [type of business] in [city]. I looked you up and couldn't find a website. Have I missed it?”"] },
      { heading: "The reason to care", paragraphs: ["“When people search for a [type of business] nearby, they usually want prices, hours and directions. Could I send you a sample page with your name on it, so you can see what they would find? It costs nothing to look.”"] },
      { heading: "“We get customers from word of mouth”", paragraphs: ["“That's a good sign. People who are recommended to you often search your name first. A page makes sure they find the right number and address.”"] },
      { heading: "“We already have a Facebook page”", paragraphs: ["“Keep it. A website is for the people searching on Google who never open Facebook, and the two can link to each other.”"] },
      { heading: "“It's too expensive”", paragraphs: ["“I can start with a single page. Let me send the sample and the price, and you can decide.”"] },
      { heading: "Before you dial", paragraphs: ["Check your country's rules on cold calls and any do-not-call register. If someone says no, thank them and take them off your list."] },
    ],
    links: [["How to find web design clients", "/guides/how-to-find-web-design-clients"], ["Find businesses without a website", "/leads"]],
  },
  {
    slug: "how-to-build-a-cold-email-list-of-local-businesses",
    title: "How to build a cold email list of local businesses (that stays legal)",
    description: "Build a cold email list of local businesses: choose a niche and area, keep only records with a real email, check consent rules, and send small, personal batches.",
    intro: "A good cold email list is small, specific and recent. Pick one type of business in one area, keep only records with a real email address, and check your country's consent rules before you send anything.",
    updated: "2026-12-11",
    sections: [
      { heading: "1. Choose one niche and one area", paragraphs: ["Emails that mention the reader's trade and city get far more replies than generic ones. Start with one business type, such as dentists or roofers, in one city or region."] },
      { heading: "2. Filter for records with an email", steps: ["Search the business type and area.", "Turn on the has-email filter.", "Set a minimum quality score so closed or duplicate businesses drop out.", "Export to CSV or Excel."] },
      { heading: "3. Check the rules before you send", paragraphs: ["Rules differ by country. The UK and EU allow some business-to-business email but require an easy opt-out, and Germany is stricter and usually expects prior consent. Canada's CASL and Australia's Spam Act need consent or a clear exemption. The US CAN-SPAM Act requires a real address and a working unsubscribe link. This is general information, not legal advice."] },
      { heading: "4. Send small, personal batches", paragraphs: ["Warm up a new sending domain, send a few dozen emails a day at first, and write the first line yourself for each business. Mention something specific, such as their missing website or a slow mobile site."] },
      { heading: "5. Remove anyone who says no", paragraphs: ["Honour every opt-out straight away and keep a suppression list. It protects your domain's reputation as well as the recipient."] },
    ],
    links: [["Email lists by business type", "/leads"], ["Business databases by country", "/business-database"], ["Pricing", "/pricing"]],
  },
  {
    slug: "how-to-find-clients-for-an-seo-agency",
    title: "How to find clients for an SEO agency: a lead list method",
    description: "Find SEO clients by targeting local businesses with weak websites: slow mobile scores, no social profiles, or only a social page instead of a site.",
    intro: "The best SEO prospects already have a website that isn't working for them. A slow mobile score or a site with no basics is a concrete problem you can show in your first message.",
    updated: "2026-12-11",
    sections: [
      { heading: "1. Pick businesses that live on local search", paragraphs: ["Dentists, lawyers, plumbers, roofers and HVAC contractors win most of their customers from local searches, and a single new client is worth a lot to them. That makes SEO an easy sell."] },
      { heading: "2. Find the weak websites", steps: ["Search the business type in your city.", "Keep the ones with their own website.", "Run a PageSpeed check and keep those scoring under 50 on mobile.", "Add businesses that only have a social page: they want to be found but have no site to rank."] },
      { heading: "3. Lead with the number", paragraphs: ["“Your site scores 23 out of 100 on mobile in Google's own test” opens more conversations than “we do SEO”. Attach a screenshot and offer a short call to walk through the fixes."] },
      { heading: "4. Follow up and track", paragraphs: ["Follow up twice, a few days apart, and record every reply in your list. Most agencies win from the second or third touch."] },
    ],
    links: [["Lawyer email list", "/leads/lawyers"], ["Plumber email list", "/leads/plumbers"], ["Cold call script", "/guides/cold-call-script-for-businesses-without-a-website"]],
  },
  {
    slug: "how-to-buy-a-b2b-lead-list",
    title: "How to buy a B2B lead list: 7 checks before you pay",
    description: "Before you buy a B2B lead list, check the source and licence, freshness, duplicates, field coverage, quality scoring, the price per usable record and the opt-out process.",
    intro: "Most bought lead lists disappoint because of old, duplicated or scraped data. Ask these seven questions before you pay for any list, including ours.",
    updated: "2026-12-11",
    sections: [
      { heading: "1. Where does the data come from?", paragraphs: ["Ask for the source and licence. Data scraped from a platform that forbids it can be taken down and leaves the risk with you. LeadVeed uses Overture Maps (CDLA Permissive 2.0) and All The Places (CC0)."] },
      { heading: "2. How fresh is it?", paragraphs: ["Businesses open and close all the time. Ask when the list was last refreshed. Monthly is good; anything older than a year will have many closed businesses."] },
      { heading: "3. Are duplicates merged?", paragraphs: ["The same business often appears several times across sources. Paying for duplicates quietly raises your price per lead."] },
      { heading: "4. Which fields are filled?", paragraphs: ["Ask what share of records have a phone, a website and an email. A list of 10,000 names with 5% emails is really a list of 500 emails."] },
      { heading: "5. Is there a quality score?", paragraphs: ["A score lets you skip weak records before you export them, so you only pay for leads worth calling."] },
      { heading: "6. What does a usable record really cost?", paragraphs: ["Divide the price by the number of records that have the field you need. Compare that number, not the headline count."] },
      { heading: "7. How are opt-outs handled?", paragraphs: ["A responsible provider lets businesses remove themselves. LeadVeed has a public Remove my data page."] },
    ],
    links: [["Pricing", "/pricing"], ["Data sources and licences", "/data-licensing"], ["Frontage Leads alternative", "/compare/frontage-leads-alternative"]],
  },
  {
    slug: "free-b2b-lead-database",
    title: "Free B2B lead databases: what you can get without paying",
    description: "What a free B2B lead database really gives you: open map data you process yourself, or a free plan such as LeadVeed's 100 records a month in every country.",
    intro: "You can get local business leads free in two ways: download open map data and process it yourself, or use a free plan that has already cleaned it. Here is what each involves.",
    updated: "2026-12-11",
    sections: [
      { heading: "Option 1: open data, done yourself", paragraphs: ["Overture Maps and All The Places publish tens of millions of places under open licences. They are free, but they are large files that need data tools to filter, deduplicate and clean, and they have no quality score."] },
      { heading: "Option 2: a free plan on a lead tool", paragraphs: ["LeadVeed's free plan gives 100 records a month in every country with no card. The records are already merged from both sources, deduplicated, scored from 0 to 100, and can be filtered by email, phone, no website and more."] },
      { heading: "When it is worth paying", paragraphs: ["Once you are contacting more than a few hundred businesses a month, a paid plan costs less than the time spent cleaning data. LeadVeed Pro is $7 a month for 10,000 exports."] },
    ],
    links: [["Get 100 free leads a month", "/login?signup=1"], ["Pricing", "/pricing"], ["Business databases by country", "/business-database"]],
  },
];

export const findGuide = (s: string) => GUIDES.find((g) => g.slug === s);
