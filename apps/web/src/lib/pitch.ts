import type { SeoCategory, SeoCity } from "./seo-pages";

/** What each kind of business gets from a website: the opening for a pitch. */
export const PITCH: Record<SeoCategory["slug"], { need: string; offer: string }> = {
  dentists: { need: "Patients look up treatments, opening hours and how to book before they choose a dentist.", offer: "a short site with treatments, hours, a map and a booking or WhatsApp button" },
  restaurants: { need: "Diners want the menu, prices and location before they decide where to eat.", offer: "a one-page site with the menu, photos, directions and a button to reserve or order" },
  "beauty-salons": { need: "Clients compare services, prices and photos of past work before booking.", offer: "a page with a price list, a photo gallery and online or WhatsApp booking" },
  "hair-salons": { need: "Clients want to see styles, prices and free slots without having to call.", offer: "a page with a price list, photos of cuts and colour work, and a booking button" },
  gyms: { need: "New members check fees, timings, equipment and class schedules first.", offer: "a site with membership fees, the class timetable, photos and a free trial form" },
  hotels: { need: "Guests who can only book through travel sites cost the hotel a commission on each stay.", offer: "a site with rooms, photos and a direct booking enquiry form" },
  "real-estate-agents": { need: "Buyers and tenants want to browse listings and check the agent is genuine.", offer: "a site with current listings, an enquiry form and client reviews" },
  "car-repair-shops": { need: "Drivers with a problem search for a nearby workshop and call the one that looks reliable.", offer: "a page with services, location, hours and a tap-to-call button" },
  electricians: { need: "People with an urgent fault call the first electrician who looks trustworthy.", offer: "a page with services, areas covered, reviews and a tap-to-call button" },
  cafes: { need: "Visitors check the menu, photos and opening hours before they walk over.", offer: "a one-page site with the menu, photos, hours and directions" },
  accountants: { need: "Business owners want to see services and qualifications before sharing their books.", offer: "a site that sets out services and credentials, with a consultation form" },
  contractors: { need: "Clients want proof of finished work before they ask for a quote.", offer: "a portfolio site with project photos, reviews and a quote request form" },
};

/** Contact rules worth checking before outreach. Deliberately general: not legal advice. */
const RULES: Partial<Record<SeoCity["country"], string>> = {
  GB: "In the UK, screen numbers against the Telephone Preference Service and its corporate list before cold calling.",
  US: "In the US, check the Do Not Call rules and your state's law. Automated calls and texts to mobiles generally need consent.",
  CA: "In Canada, check the national Do Not Call rules, and Canada's anti-spam law (CASL) before sending email.",
  AU: "In Australia, check the Do Not Call Register, and the Spam Act before sending email or texts.",
  DE: "Germany is strict about unsolicited contact: email generally needs prior consent, and business calls need a good reason to expect interest.",
  SG: "In Singapore, check the Do Not Call Registry before calling or messaging.",
  IN: "In India, check the telecom regulator's Do Not Disturb rules before calling or texting.",
  AE: "The UAE regulates telemarketing calls, including when they can be made. Check the current rules before calling.",
};

export const contactRule = (country: SeoCity["country"]) =>
  RULES[country] ?? "Check local rules on unsolicited calls and messages before you start.";
