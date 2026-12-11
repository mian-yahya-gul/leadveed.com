import { countryName } from "./format";
import type { Stats } from "./types";

/** Countries big enough for their own "business database" page. */
export const MIN_COUNTRY_LEADS = 20_000;

export const countrySlug = (code: string) =>
  countryName(code).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const seoCountries = (stats: Stats | null) =>
  (stats?.byCountry ?? []).filter((c) => c.n >= MIN_COUNTRY_LEADS && countryName(c.country) !== c.country.toUpperCase());

export const findCountry = (stats: Stats | null, slug: string) => seoCountries(stats).find((c) => countrySlug(c.country) === slug);
