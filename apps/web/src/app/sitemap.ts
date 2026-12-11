import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/format";
import { COMPARISONS } from "@/lib/compare";
import { GUIDES } from "@/lib/guides";
import { SEO_CATEGORIES, SEO_CITIES } from "@/lib/seo-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: [string, number][] = [["", 1], ["/pricing", 0.9], ["/data-licensing", 0.6], ["/contact", 0.5],
    ["/privacy", 0.3], ["/terms", 0.3], ["/refunds", 0.3], ["/remove-my-data", 0.3]];
  pages.push(["/leads", 0.8], ...COMPARISONS.map((c): [string, number] => [`/compare/${c.slug}`, 0.7]));
  pages.push(["/guides", 0.7], ...GUIDES.map((g): [string, number] => [`/guides/${g.slug}`, 0.7]));
  pages.push(...SEO_CATEGORIES.map((c): [string, number] => [`/leads/${c.slug}`, 0.8]));
  for (const c of SEO_CATEGORIES) for (const city of SEO_CITIES) pages.push([`/leads/${c.slug}/${city.slug}`, 0.6]);
  return pages.map(([p, priority]) => ({ url: `${SITE_URL}${p}`, lastModified: now, changeFrequency: "weekly", priority }));
}
