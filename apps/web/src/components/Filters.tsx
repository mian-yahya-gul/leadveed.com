"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { Briefcase, ChevronRight, Loader2, MapPin, RotateCcw, Search, X } from "lucide-react";
import { Autocomplete } from "./Autocomplete";
import { countryName, flag, humanize } from "@/lib/format";
import { groupLabel } from "@/lib/groups";
import { CategoryPicker } from "./CategoryPicker";

type Tri = "" | "true" | "false";

export function Filters({ countries, lockedCountry }: { countries: { country: string; n: number }[]; lockedCountry?: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [cityInput, setCityInput] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const closePicker = useCallback(() => setPickerOpen(false), []);
  const [quality, setQuality] = useState(Number(sp.get("min_quality") ?? 0));

  useEffect(() => { setQ(sp.get("q") ?? ""); setQuality(Number(sp.get("min_quality") ?? 0)); }, [sp]);

  function set(patch: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === "") next.delete(k); else next.set(k, v); }
    next.delete("page");
    start(() => router.push(`${pathname}?${next}`, { scroll: false }));
  }

  const country = sp.get("country") ?? "";
  const city = sp.get("city") ?? "";
  const categories = (sp.get("category") ?? "").split(",").filter(Boolean);
  const group = sp.get("group") ?? "";
  const activeCount = [...sp.keys()].filter((k) => !["page", "sort", "view"].includes(k)).length;

  return (
    <aside className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="font-sans text-sm font-bold text-ink-950">Filters {pending && <Loader2 className="ml-1 inline h-3.5 w-3.5 animate-spin text-brand-500" />}</h2>
        {activeCount > 0 && (
          <button onClick={() => start(() => router.push(pathname))} className="inline-flex items-center gap-1 text-xs font-medium text-ink-500 hover:text-ink-900">
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); set({ q }); }}>
        <label className="label" htmlFor="kw">Keyword</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input id="kw" className="input pl-10" placeholder="Name or type of business" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => q !== (sp.get("q") ?? "") && set({ q })} />
        </div>
      </form>

      <div>
        <label className="label" htmlFor="country">Country</label>
        {lockedCountry ? (
          <div className="rounded-xl border border-ink-200 bg-ink-50 px-3 py-2.5 text-sm">
            <div className="font-medium text-ink-900">{flag(lockedCountry)} {countryName(lockedCountry)}</div>
            <p className="mt-1 text-xs text-ink-500">The free plan covers one country. <a href="/account" className="font-semibold text-brand-700">Change it</a> or <a href="/pricing" className="font-semibold text-brand-700">upgrade</a> for every country.</p>
          </div>
        ) : (
          <select id="country" className="input" value={country} onChange={(e) => set({ country: e.target.value, city: null })}>
            <option value="">All countries</option>
            {countries.map((c) => <option key={c.country} value={c.country}>{flag(c.country)} {countryName(c.country)}</option>)}
          </select>
        )}
      </div>

      <div>
        <label className="label">City</label>
        {city ? (
          <Chip onClear={() => set({ city: null })}><MapPin className="h-3.5 w-3.5" /> {city}</Chip>
        ) : (
          <Autocomplete field="city" value={cityInput} onChange={setCityInput} country={lockedCountry || country || undefined}
            placeholder="Start typing a city" icon={<MapPin className="h-4 w-4" />}
            onPick={(s) => { setCityInput(""); set({ city: s.value, country: lockedCountry ? null : s.country ?? country }); }} />
        )}
      </div>

      <div>
        <span className="label">Industry or profession</span>
        <button type="button" onClick={() => setPickerOpen(true)}
          className="input flex items-center justify-between gap-2 text-left text-ink-500 hover:border-brand-300">
          <span className="flex min-w-0 items-center gap-2"><Briefcase className="h-4 w-4 shrink-0 text-ink-400" />
            <span className="truncate">{categories.length || group ? "Change or add more" : "Browse 2,000+ categories"}</span></span>
          <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" />
        </button>
        {(categories.length > 0 || group) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {group && <Chip onClear={() => set({ group: null })}>{groupLabel(group)}</Chip>}
            {categories.map((c) => (
              <Chip key={c} onClear={() => set({ category: categories.filter((x) => x !== c).join(",") || null })}>{humanize(c)}</Chip>
            ))}
          </div>
        )}
        {pickerOpen && <CategoryPicker open onClose={closePicker} country={lockedCountry || country || undefined}
          selected={categories} onApply={(keys) => set({ category: keys.join(",") || null, group: null })} />}
      </div>

      <div className="space-y-4 border-t border-ink-100 pt-6">
        <Segment label="Website" value={(sp.get("has_website") ?? "") as Tri} onChange={(v) => set({ has_website: v, real_website: v === "false" ? null : sp.get("real_website") })}
          options={[["", "Any"], ["true", "Has website"], ["false", "No website"]]} />
        <div>
          <Toggle label="Own website only (skip Facebook or Instagram-only pages)" checked={sp.get("real_website") === "true"}
            onChange={(on) => set({ real_website: on ? "true" : null, has_website: on && sp.get("has_website") === "false" ? null : sp.get("has_website") })} />
          <p className="mt-1 text-xs leading-5 text-ink-400">A social page counts as a “website” in the raw data. This keeps businesses with a real site, which is usually who you want for web and SEO work.</p>
        </div>
        <Segment label="Phone" value={(sp.get("has_phone") ?? "") as Tri} onChange={(v) => set({ has_phone: v })}
          options={[["", "Any"], ["true", "Has phone"]]} />
        <Segment label="Email" value={(sp.get("has_email") ?? "") as Tri} onChange={(v) => set({ has_email: v })}
          options={[["", "Any"], ["true", "Has email"]]} />
        <Segment label="Social profiles" value={(sp.get("has_socials") ?? "") as Tri} onChange={(v) => set({ has_socials: v })}
          options={[["", "Any"], ["true", "Has"], ["false", "None"]]} />
      </div>

      <div className="space-y-4 border-t border-ink-100 pt-6">
        <div>
          <div className="flex items-center justify-between">
            <span className="label mb-0">Minimum quality</span>
            <span className="text-xs font-bold tabular-nums text-brand-700">{quality > 0 ? `${quality}+` : "Any"}</span>
          </div>
          <input type="range" min={0} max={95} step={5} value={quality} aria-label="Minimum quality score"
            onChange={(e) => setQuality(Number(e.target.value))}
            onMouseUp={() => set({ min_quality: quality ? String(quality) : null })}
            onTouchEnd={() => set({ min_quality: quality ? String(quality) : null })}
            onKeyUp={() => set({ min_quality: quality ? String(quality) : null })}
            className="mt-3 w-full accent-brand-600" />
        </div>
        <div>
          <label className="label" htmlFor="audit">Website score (PageSpeed, mobile)</label>
          <select id="audit" className="input" value={auditValue(sp)} onChange={(e) => set(AUDIT_OPTIONS[e.target.value]?.patch ?? {})}>
            {Object.entries(AUDIT_OPTIONS).map(([k, o]) => <option key={k} value={k}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="conf">Minimum confidence</label>
          <select id="conf" className="input" value={sp.get("min_confidence") ?? ""} onChange={(e) => set({ min_confidence: e.target.value || null })}>
            <option value="">Any</option>
            {["0.5", "0.6", "0.7", "0.8", "0.9"].map((v) => <option key={v} value={v}>{v}+ {v === "0.8" ? "(very likely still open)" : ""}</option>)}
          </select>
        </div>
        <Toggle label="New in the last 45 days" checked={!!sp.get("new_days")}
          onChange={(on) => set({ new_days: on ? "45" : null })} />
      </div>
    </aside>
  );
}

const AUDIT_OPTIONS: Record<string, { label: string; patch: Record<string, string | null> }> = {
  any: { label: "Any", patch: { audited: null, pagespeed_max: null } },
  audited: { label: "Audited only", patch: { audited: "true", pagespeed_max: null } },
  "49": { label: "Scoring 49 or less (slow)", patch: { audited: null, pagespeed_max: "49" } },
  "39": { label: "Scoring 39 or less", patch: { audited: null, pagespeed_max: "39" } },
  "29": { label: "Scoring 29 or less", patch: { audited: null, pagespeed_max: "29" } },
  not: { label: "Not audited yet", patch: { audited: "false", pagespeed_max: null } },
};

function auditValue(sp: { get(k: string): string | null }): string {
  const max = sp.get("pagespeed_max");
  if (max && AUDIT_OPTIONS[max]) return max;
  if (sp.get("audited") === "true") return "audited";
  if (sp.get("audited") === "false") return "not";
  return "any";
}

function Chip({ children, onClear }: { children: React.ReactNode; onClear: () => void }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 py-2 pl-3 pr-2 text-sm font-medium text-brand-800">
      <span className="flex min-w-0 items-center gap-1.5 truncate">{children}</span>
      <button onClick={onClear} aria-label="Clear" className="rounded-md p-0.5 hover:bg-brand-100"><X className="h-3.5 w-3.5" /></button>
    </span>
  );
}

function Segment({ label, value, options, onChange }: { label: string; value: Tri; options: [Tri, string][]; onChange: (v: Tri) => void }) {
  return (
    <div>
      <span className="label">{label}</span>
      <div className="grid rounded-xl bg-ink-100/70 p-1 text-xs font-semibold" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map(([v, l]) => (
          <button key={v} onClick={() => onChange(v)} aria-pressed={value === v}
            className={`rounded-lg px-2 py-1.5 transition ${value === v ? "bg-white text-ink-950 shadow-sm" : "text-ink-500 hover:text-ink-800"}`}>
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-ink-700">
      {label}
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={`relative h-6 w-10 shrink-0 rounded-full transition ${checked ? "bg-brand-600" : "bg-ink-200"}`}>
        <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition ${checked ? "left-5" : "left-1"}`} />
      </button>
    </label>
  );
}
