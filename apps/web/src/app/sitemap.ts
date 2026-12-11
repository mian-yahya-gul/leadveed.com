import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/format";
import { COMPARISONS } from "@/lib/compare";
import { GUIDES } from "@/lib/guides";
import { SEO_CATEGORIES, SEO_CITIES } from "@/lib/seo-pages";
import { getStats } from "@/lib/api";
import { countrySlug, seoCountries } from "@/lib/countries-seo";

// Country pages come from live stats, so build the sitemap per request.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const pages: [string, number][] = [["", 1], ["/pricing", 0.9], ["/mcp", 0.7], ["/data-licensing", 0.6], ["/contact", 0.5],
    ["/privacy", 0.3], ["/terms", 0.3], ["/refunds", 0.3], ["/remove-my-data", 0.3]];
  pages.push(["/leads", 0.8], ...COMPARISONS.map((c): [string, number] => [`/compare/${c.slug}`, 0.7]));
  pages.push(["/guides", 0.7], ...GUIDES.map((g): [string, number] => [`/guides/${g.slug}`, 0.7]));
  pages.push(...SEO_CATEGORIES.map((c): [string, number] => [`/leads/${c.slug}`, 0.8]));
  pages.push(["/business-database", 0.8], ...seoCountries(await getStats()).map((c): [string, number] => [`/business-database/${countrySlug(c.country)}`, 0.7]));
  for (const c of SEO_CATEGORIES) for (const city of SEO_CITIES) pages.push([`/leads/${c.slug}/${city.slug}`, 0.6]);
  return pages.map(([p, priority]) => ({ url: `${SITE_URL}${p}`, lastModified: now, changeFrequency: "weekly", priority }));
}
