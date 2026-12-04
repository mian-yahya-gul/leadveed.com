import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/format";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: [string, number][] = [["", 1], ["/pricing", 0.9], ["/data-licensing", 0.6], ["/contact", 0.5],
    ["/privacy", 0.3], ["/terms", 0.3], ["/refunds", 0.3], ["/remove-my-data", 0.3]];
  return pages.map(([p, priority]) => ({ url: `${SITE_URL}${p}`, lastModified: now, changeFrequency: "weekly", priority }));
}
