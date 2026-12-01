"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";

/**
 * Desktop: the filters sit in a sticky sidebar.
 * Phones and tablets: a "Filters" button opens them in a full-height sheet, so results come first.
 */
export function FilterPanel({ children, found }: { children: React.ReactNode; found: number | null }) {
  const [open, setOpen] = useState(false);
  const sp = useSearchParams();
  const active = [...sp.keys()].filter((k) => !["page", "sort", "view"].includes(k)).length;

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-outline w-full justify-between lg:hidden" aria-expanded={open}>
        <span className="flex items-center gap-2"><SlidersHorizontal className="h-4 w-4" /> Filters</span>
        {active > 0 && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">{active}</span>}
      </button>

      {open && <div className="fixed inset-0 z-50 bg-ink-950/40 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />}
      {/* One copy of the filters: a sticky sidebar on desktop, a sheet on smaller screens when open. */}
      <div role={open ? "dialog" : undefined} aria-modal={open || undefined} aria-label="Filters"
        className={open
          ? "fixed inset-y-0 left-0 z-50 flex w-full max-w-sm animate-fade-up flex-col bg-white shadow-pop lg:static lg:z-auto lg:block lg:max-w-none lg:animate-none lg:bg-transparent lg:shadow-none"
          : "hidden lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-2"}>
        {open && (
          <div className="flex items-center justify-end border-b border-ink-100 px-3 py-2 lg:hidden">
            <button onClick={() => setOpen(false)} aria-label="Close filters" className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100"><X className="h-5 w-5" /></button>
          </div>
        )}
        <div className={open ? "flex-1 overflow-y-auto px-5 py-5 lg:p-0" : ""}>{children}</div>
        {open && (
          <div className="border-t border-ink-100 p-4 lg:hidden">
            <button onClick={() => setOpen(false)} className="btn-primary w-full py-3">
              {found === null ? "Show results" : `Show ${found.toLocaleString("en-US")} result${found === 1 ? "" : "s"}`}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
