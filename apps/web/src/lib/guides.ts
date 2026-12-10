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
];

export const findGuide = (s: string) => GUIDES.find((g) => g.slug === s);
