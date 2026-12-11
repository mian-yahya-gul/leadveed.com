/** Programmatic landing pages: one per (category, city), each filled with live counts from the database. */
export const SEO_CATEGORIES = [
  { slug: "dentists", key: "dental_clinic", one: "dentist", many: "Dentists" },
  { slug: "restaurants", key: "restaurant", one: "restaurant", many: "Restaurants" },
  { slug: "beauty-salons", key: "beauty_salon", one: "beauty salon", many: "Beauty salons" },
  { slug: "hair-salons", key: "hair_salon", one: "hair salon", many: "Hair salons" },
  { slug: "gyms", key: "gym", one: "gym", many: "Gyms" },
  { slug: "hotels", key: "hotel", one: "hotel", many: "Hotels" },
  { slug: "real-estate-agents", key: "real_estate_agent", one: "real estate agent", many: "Real estate agents" },
  { slug: "car-repair-shops", key: "automotive_repair", one: "car repair shop", many: "Car repair shops" },
  { slug: "electricians", key: "electrician", one: "electrician", many: "Electricians" },
  { slug: "cafes", key: "cafe", one: "cafe", many: "Cafes" },
  { slug: "accountants", key: "accountant", one: "accountant", many: "Accountants" },
  { slug: "contractors", key: "contractor", one: "contractor", many: "Contractors" },
  { slug: "lawyers", key: "attorney_or_law_firm", one: "lawyer", many: "Lawyers" },
  { slug: "plumbers", key: "plumbing", one: "plumber", many: "Plumbers" },
  { slug: "roofers", key: "roofing", one: "roofer", many: "Roofers" },
  { slug: "hvac-contractors", key: "hvac_service", one: "HVAC contractor", many: "HVAC contractors" },
  { slug: "chiropractors", key: "chiropractic", one: "chiropractor", many: "Chiropractors" },
  { slug: "doctors", key: "doctors_office", one: "doctor", many: "Doctors' offices" },
  { slug: "insurance-agents", key: "insurance_agency", one: "insurance agent", many: "Insurance agents" },
  { slug: "car-dealers", key: "auto_dealer", one: "car dealer", many: "Car dealers" },
  { slug: "landscapers", key: "landscaping", one: "landscaper", many: "Landscapers" },
  { slug: "cleaning-services", key: "cleaning_service", one: "cleaning service", many: "Cleaning services" },
  { slug: "veterinarians", key: "veterinarian", one: "veterinarian", many: "Veterinarians" },
  { slug: "spas", key: "spa", one: "spa", many: "Spas" },
  { slug: "photographers", key: "photography_service", one: "photographer", many: "Photographers" },
  { slug: "pharmacies", key: "pharmacy", one: "pharmacy", many: "Pharmacies" },
  { slug: "interior-designers", key: "interior_design", one: "interior designer", many: "Interior designers" },
  { slug: "travel-agents", key: "travel_agent", one: "travel agent", many: "Travel agents" },
] as const;

export const SEO_CITIES = [
  // Main markets first (US, UK, Canada, Australia, Europe); the order sets link order on hub pages.
  { slug: "new-york", name: "New York", country: "US" }, { slug: "los-angeles", name: "Los Angeles", country: "US" },
  { slug: "chicago", name: "Chicago", country: "US" }, { slug: "houston", name: "Houston", country: "US" },
  { slug: "miami", name: "Miami", country: "US" }, { slug: "dallas", name: "Dallas", country: "US" },
  { slug: "phoenix", name: "Phoenix", country: "US" }, { slug: "philadelphia", name: "Philadelphia", country: "US" },
  { slug: "san-diego", name: "San Diego", country: "US" }, { slug: "san-francisco", name: "San Francisco", country: "US" },
  { slug: "austin", name: "Austin", country: "US" }, { slug: "atlanta", name: "Atlanta", country: "US" },
  { slug: "boston", name: "Boston", country: "US" }, { slug: "seattle", name: "Seattle", country: "US" },
  { slug: "denver", name: "Denver", country: "US" }, { slug: "las-vegas", name: "Las Vegas", country: "US" },
  { slug: "london", name: "London", country: "GB" }, { slug: "manchester", name: "Manchester", country: "GB" },
  { slug: "birmingham", name: "Birmingham", country: "GB" }, { slug: "glasgow", name: "Glasgow", country: "GB" },
  { slug: "toronto", name: "Toronto", country: "CA" }, { slug: "vancouver", name: "Vancouver", country: "CA" },
  { slug: "calgary", name: "Calgary", country: "CA" }, { slug: "sydney", name: "Sydney", country: "AU" },
  { slug: "melbourne", name: "Melbourne", country: "AU" }, { slug: "brisbane", name: "Brisbane", country: "AU" },
  { slug: "perth", name: "Perth", country: "AU" }, { slug: "auckland", name: "Auckland", country: "NZ" },
  { slug: "dublin", name: "Dublin", country: "IE" }, { slug: "berlin", name: "Berlin", country: "DE" },
  { slug: "paris", name: "Paris", country: "FR" }, { slug: "amsterdam", name: "Amsterdam", country: "NL" },
  { slug: "madrid", name: "Madrid", country: "ES" }, { slug: "dubai", name: "Dubai", country: "AE" },
  { slug: "abu-dhabi", name: "Abu Dhabi", country: "AE" }, { slug: "riyadh", name: "Riyadh", country: "SA" },
  { slug: "singapore", name: "Singapore", country: "SG" }, { slug: "mumbai", name: "Mumbai", country: "IN" },
  { slug: "delhi", name: "Delhi", country: "IN" }, { slug: "lahore", name: "Lahore", country: "PK" },
  { slug: "karachi", name: "Karachi", country: "PK" }, { slug: "islamabad", name: "Islamabad", country: "PK" },
] as const;

export type SeoCategory = (typeof SEO_CATEGORIES)[number];
export type SeoCity = (typeof SEO_CITIES)[number];

/** Buyer-intent name for a page, like "Dentist leads". */
export const leadTerm = (c: SeoCategory) => `${c.one[0].toUpperCase()}${c.one.slice(1)} leads`;

/** Title of a category's worldwide list page, like "Dentist email list and leads database". */
export const listTitle = (c: SeoCategory) => `${c.one[0].toUpperCase()}${c.one.slice(1)} email list and leads database`;

export const findCategory = (s: string) => SEO_CATEGORIES.find((c) => c.slug === s);
export const findCity = (s: string) => SEO_CITIES.find((c) => c.slug === s);

/** Query string for the app's search page and the API. */
export const searchQs = (c: SeoCategory, city: SeoCity, extra = "") =>
  `category=${c.key}&city=${encodeURIComponent(city.name)}&country=${city.country}${extra}`;
