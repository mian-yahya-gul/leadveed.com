"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Coins, Database, LayoutDashboard, Menu, Search, Tag, X } from "lucide-react";
import { nf } from "@/lib/format";

/** Hamburger menu for screens narrower than the desktop nav. */
export function MobileNav({ dark, signedIn, records }: { dark?: boolean; signedIn: boolean; records: number | null }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  const item = "flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-semibold text-ink-900 hover:bg-ink-50";
  return (
    <div className="md:hidden">
      <button onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}
        className={`grid h-9 w-9 place-items-center rounded-lg ${dark ? "text-white hover:bg-white/10" : "text-ink-800 hover:bg-ink-100"}`}>
        <Menu className="h-5 w-5" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-ink-950/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <nav onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)} className="absolute inset-x-3 top-3 animate-fade-up rounded-2xl bg-white p-3 shadow-pop">
            <div className="flex items-center justify-between px-3 pb-2 pt-1">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-400">Menu</span>
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100"><X className="h-5 w-5" /></button>
            </div>
            <Link href="/search" className={item}><Search className="h-5 w-5 text-brand-600" /> Search leads</Link>
            <Link href="/pricing" className={item}><Tag className="h-5 w-5 text-brand-600" /> Pricing</Link>
            <Link href="/data-licensing" className={item}><Database className="h-5 w-5 text-brand-600" /> Our data</Link>
            <div className="my-2 border-t border-ink-100" />
            {signedIn ? (
              <>
                <Link href="/dashboard" className={item}><LayoutDashboard className="h-5 w-5 text-brand-600" /> Dashboard</Link>
                {records !== null && (
                  <Link href="/pricing" className="mx-3 mt-1 flex items-center justify-between rounded-xl bg-signal-300/60 px-3 py-2.5 text-sm font-semibold text-ink-900">
                    <span className="flex items-center gap-2"><Coins className="h-4 w-4" /> Records left this month</span>{nf.format(records)}
                  </Link>
                )}
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 p-1">
                <Link href="/login" className="btn-outline">Sign in</Link>
                <Link href="/login?signup=1" className="btn-primary">Get 500 free leads</Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
