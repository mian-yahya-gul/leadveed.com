import { nf } from "@/lib/format";
import type { Summary } from "@/lib/types";

/** Headline counts for the whole result set, not just this page. */
export function SummaryStrip({ s, capped }: { s: Summary; capped: boolean }) {
  const items: [string, number, string?][] = [
    ["Matching", s.matching],
    ["With phone", s.withPhone],
    ["With website", s.withWebsite],
    ["Own website", s.realWebsite, "Not just a Facebook or Instagram page"],
    ["With email", s.withEmail],
    ["Cities", s.cities],
    ["Categories", s.categories],
  ];
  return (
    <div className="mb-5">
      <dl className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-7">
        {items.map(([k, v, hint]) => (
          <div key={k} className="min-w-[96px] shrink-0 rounded-xl border border-ink-100 bg-white px-3 py-2 sm:min-w-0 sm:py-2.5" title={hint}>
            <dd className="font-display text-lg font-extrabold tabular-nums text-ink-950">{nf.format(v)}{capped && k === "Matching" ? "+" : ""}</dd>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-500">{k}</dt>
          </div>
        ))}
      </dl>
      {capped && <p className="mt-1.5 text-xs text-ink-400">Counts cover the first 100,000 matches. Narrow the filters for exact numbers.</p>}
    </div>
  );
}
