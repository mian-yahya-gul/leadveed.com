import Link from "next/link";
import { X } from "lucide-react";
import { countryName, flag, humanize } from "@/lib/format";
import { groupLabel } from "@/lib/groups";

/** Human labels for each search filter, so they can be shown as removable chips. */
function label(k: string, v: string): string | null {
  switch (k) {
    case "q": return `“${v}”`;
    case "country": return `${flag(v)} ${countryName(v)}`;
    case "city": return v;
    case "group": return groupLabel(v);
    case "category": { const c = v.split(",").filter(Boolean); return c.length > 1 ? `${humanize(c[0])} +${c.length - 1}` : humanize(v); }
    case "has_website": return v === "true" ? "Has website" : "No website";
    case "real_website": return v === "true" ? "Own website only" : null;
    case "has_phone": return v === "true" ? "Has phone" : "No phone";
    case "has_email": return v === "true" ? "Has email" : "No email";
    case "has_socials": return v === "true" ? "Has socials" : "No socials";
    case "min_quality": return `Quality ${v}+`;
    case "min_confidence": return `Confidence ${v}+`;
    case "pagespeed_max": return `PageSpeed ≤ ${v}`;
    case "audited": return v === "true" ? "Audited" : "Not audited yet";
    case "new_days": return `New in ${v} days`;
    default: return null;
  }
}

export function ActiveFilters({ q, locked }: { q: Record<string, string>; locked?: string | null }) {
  const chips = Object.entries(q)
    .filter(([k]) => !(k === "country" && locked))
    .map(([k, v]) => [k, label(k, v)] as const)
    .filter((c): c is readonly [string, string] => !!c[1]);
  if (!chips.length) return null;

  const without = (key: string) => {
    const n = new URLSearchParams(q);
    n.delete(key);
    n.delete("page");
    if (key === "country") n.delete("city");
    return `/search?${n}`;
  };
  const keep = new URLSearchParams(Object.entries(q).filter(([k]) => ["sort", "view"].includes(k)));

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map(([k, text]) => (
        <Link key={k} href={without(k)} scroll={false} aria-label={`Remove filter ${text}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 py-1 pl-3 pr-2 text-xs font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-100">
          {text} <X className="h-3.5 w-3.5 opacity-60" />
        </Link>
      ))}
      {chips.length > 1 && (
        <Link href={`/search${keep.size ? `?${keep}` : ""}`} scroll={false} className="px-1 text-xs font-semibold text-ink-500 hover:text-ink-900">
          Clear all
        </Link>
      )}
    </div>
  );
}
