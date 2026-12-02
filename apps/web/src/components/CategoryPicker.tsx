"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronRight, Loader2, Search, X } from "lucide-react";
import { nf } from "@/lib/format";

/**
 * The industry picker: every business category we have, grouped the way Overture's taxonomy groups
 * them (industry → section → category), with live lead counts for the chosen country.
 * Picking a section or category also finds everything under it (the API matches the whole branch).
 *
 * public/categories.json is made by scripts/categories.mjs: { key: [label, parentKey | null] }.
 */
type Tree = Record<string, [string, string | null]>;

let treeCache: Promise<Tree> | null = null;
const loadTree = () => (treeCache ??= fetch("/categories.json").then((r) => r.json()));

export function CategoryPicker({ open, onClose, country, selected, onApply }: {
  open: boolean; onClose: () => void; country?: string; selected: string[]; onApply: (keys: string[]) => void;
}) {
  const [tree, setTree] = useState<Tree | null>(null);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set(selected));
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    loadTree().then(setTree).catch(() => setTree({}));
    const ctl = new AbortController();
    fetch(`/api/categories${country ? `?country=${country}` : ""}`, { signal: ctl.signal })
      .then((r) => r.json()).then((d) => setCounts(d.counts ?? {})).catch(() => {});
    setTimeout(() => searchRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { ctl.abort(); document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, country, onClose]);

  // children lists, and each node's total leads (its own plus everything under it)
  const { kids, total, roots } = useMemo(() => {
    const kids = new Map<string, string[]>();
    const total = new Map<string, number>();
    const roots: string[] = [];
    if (!tree) return { kids, total, roots };
    for (const [k, [, parent]] of Object.entries(tree)) {
      if (parent) { if (!kids.has(parent)) kids.set(parent, []); kids.get(parent)!.push(k); } else roots.push(k);
    }
    if (counts) {
      for (const [k, n] of Object.entries(counts)) {
        let cur: string | null = k;
        const seen = new Set<string>();
        while (cur && tree[cur] && !seen.has(cur)) { seen.add(cur); total.set(cur, (total.get(cur) ?? 0) + n); cur = tree[cur][1]; }
      }
    }
    return { kids, total, roots };
  }, [tree, counts]);

  const n = (k: string) => total.get(k) ?? 0;
  const has = (k: string) => !counts || n(k) > 0;
  const byCount = (a: string, b: string) => n(b) - n(a) || tree![a][0].localeCompare(tree![b][0]);
  const groups = roots.filter(has).sort(byCount);
  const activeGroup = group && groups.includes(group) ? group : groups[0] ?? null;

  const term = q.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!tree || term.length < 2) return [];
    return Object.entries(tree)
      .filter(([k, [label]]) => label.toLowerCase().includes(term) && (!counts || (total.get(k) ?? 0) > 0))
      .map(([k]) => k)
      .sort((a, b) => {
        // whole words first ("law" finds Law Firm before Lawn Service), then word starts, then the rest; ties by leads
        const esc = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const whole = new RegExp(`\\b${esc}\\b`), start = new RegExp(`\\b${esc}`);
        const rank = (k: string) => { const l = tree[k][0].toLowerCase(); return whole.test(l) ? 0 : start.test(l) ? 1 : 2; };
        const sa = rank(a), sb = rank(b);
        return sa - sb || (total.get(b) ?? 0) - (total.get(a) ?? 0);
      })
      .slice(0, 80);
  }, [tree, term, counts, total]);

  const toggle = (k: string) => setPicked((s) => { const x = new Set(s); if (x.has(k)) x.delete(k); else x.add(k); return x; });
  const path = (k: string) => { const out: string[] = []; let p = tree?.[k]?.[1] ?? null; while (p && tree?.[p]) { out.unshift(tree[p][0]); p = tree[p][1]; } return out.join(" › "); };

  if (!open) return null;
  // render at the top of the page, outside the sticky filter column
  return createPortal(
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink-950/40 p-0 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Choose industries" onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-5xl animate-fade-up flex-col overflow-hidden bg-white shadow-pop sm:h-[min(720px,90vh)] sm:rounded-2xl">
        {/* header and search */}
        <div className="border-b border-ink-100 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-sans text-lg font-bold text-ink-950">Industries and professions</h2>
              <p className="text-xs text-ink-500">
                {tree ? `${nf.format(Object.keys(tree).filter(has).length)} categories` : "Loading categories"}
                {country ? " with leads in this country" : ""}. Pick as many as you like.
              </p>
            </div>
            <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100"><X className="h-5 w-5" /></button>
          </div>
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input ref={searchRef} className="input pl-10" placeholder="Search, e.g. dentist, plumber, law firm, bakery" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        {/* body */}
        {!tree ? (
          <div className="grid flex-1 place-items-center text-ink-400"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : term.length >= 2 ? (
          <div className="flex-1 overflow-y-auto p-3 sm:p-4">
            {matches.length === 0 && <p className="p-6 text-center text-sm text-ink-500">No category matches “{q}”. Try a shorter word, or use the keyword box.</p>}
            <ul className="grid gap-1 sm:grid-cols-2">
              {matches.map((k) => (
                <li key={k}><Item label={tree[k][0]} sub={path(k)} count={counts ? n(k) : null} on={picked.has(k)} onClick={() => toggle(k)} /></li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
            <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-ink-100 p-2 sm:w-64 sm:flex-col sm:overflow-y-auto sm:border-b-0 sm:border-r" aria-label="Industries">
              {groups.map((g) => (
                <button key={g} onClick={() => setGroup(g)} aria-current={g === activeGroup}
                  className={`flex shrink-0 items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${g === activeGroup ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-700 hover:bg-ink-50"}`}>
                  <span className="whitespace-nowrap sm:whitespace-normal">{tree[g][0]}</span>
                  <span className="hidden items-center gap-1 text-xs tabular-nums text-ink-400 sm:flex">{counts && nf.format(n(g))}<ChevronRight className="h-3.5 w-3.5" /></span>
                </button>
              ))}
            </nav>
            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
              {activeGroup && (
                <>
                  <Item label={`All of ${tree[activeGroup][0]}`} count={counts ? n(activeGroup) : null} on={picked.has(activeGroup)} onClick={() => toggle(activeGroup)} strong />
                  <div className="mt-4 columns-1 gap-6 md:columns-2">
                    {(kids.get(activeGroup) ?? []).filter(has).sort(byCount).map((s) => (
                      <section key={s} className="mb-5 break-inside-avoid">
                        <Item label={tree[s][0]} count={counts ? n(s) : null} on={picked.has(s)} onClick={() => toggle(s)} strong />
                        <ul className="mt-0.5 border-l border-ink-100 pl-2">
                          {(kids.get(s) ?? []).filter(has).sort(byCount).map((c) => (
                            <li key={c}><Item label={tree[c][0]} count={counts ? n(c) : null} on={picked.has(c)} onClick={() => toggle(c)} /></li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* footer */}
        <div className="flex flex-wrap items-center gap-2 border-t border-ink-100 p-3 sm:p-4">
          <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
            {[...picked].slice(0, 6).map((k) => (
              <button key={k} onClick={() => toggle(k)} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pl-2.5 pr-1.5 text-xs font-semibold text-brand-800 hover:bg-brand-100">
                {tree?.[k]?.[0] ?? k} <X className="h-3 w-3" />
              </button>
            ))}
            {picked.size > 6 && <span className="py-1 text-xs text-ink-500">+{picked.size - 6} more</span>}
            {picked.size === 0 && <span className="py-1 text-xs text-ink-400">Nothing picked: all industries</span>}
          </div>
          {picked.size > 0 && <button className="btn-ghost btn-sm" onClick={() => setPicked(new Set())}>Clear</button>}
          <button className="btn-primary" onClick={() => { onApply([...picked]); onClose(); }}>
            <Check className="h-4 w-4" /> Show leads
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Item({ label, sub, count, on, onClick, strong }: { label: string; sub?: string; count: number | null; on: boolean; onClick: () => void; strong?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition ${on ? "bg-brand-50 text-brand-800" : "hover:bg-ink-50"}`}>
      <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${on ? "border-brand-600 bg-brand-600 text-white" : "border-ink-300 bg-white"}`}>
        {on && <Check className="h-3 w-3" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate ${strong ? "font-semibold text-ink-950" : "text-ink-800"}`}>{label}</span>
        {sub && <span className="block truncate text-[11px] text-ink-400">{sub}</span>}
      </span>
      {count !== null && <span className="shrink-0 text-xs tabular-nums text-ink-400">{nf.format(count)}</span>}
    </button>
  );
}
