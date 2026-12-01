"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bookmark, Check, Gauge, Loader2, X } from "lucide-react";
import { nf } from "@/lib/format";

/** "Save this search" and "Run website audits" for the current filters. */
export function SearchActions({ query, signedIn, defaultName }: { query: Record<string, string>; signedIn: boolean; defaultName: string }) {
  const router = useRouter();
  const [saveOpen, setSaveOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  const needLogin = () => router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn-outline btn-sm" onClick={() => (signedIn ? setSaveOpen(true) : needLogin())} disabled={saved}>
        {saved ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Bookmark className="h-3.5 w-3.5" />} {saved ? "Saved" : "Save search"}
      </button>
      <button className="btn-outline btn-sm" onClick={() => (signedIn ? setAuditOpen(true) : needLogin())}>
        <Gauge className="h-3.5 w-3.5" /> Run website audits
      </button>
      {saveOpen && <SaveDialog query={query} defaultName={defaultName} onClose={() => setSaveOpen(false)} onSaved={() => { setSaved(true); setSaveOpen(false); }} />}
      {auditOpen && <AuditDialog query={query} onClose={() => { setAuditOpen(false); router.refresh(); }} />}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="card w-full max-w-md animate-fade-up p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="flex items-start justify-between">
          <h3 className="text-lg font-bold text-ink-950">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-400 hover:bg-ink-100"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function SaveDialog({ query, defaultName, onClose, onSaved }: { query: Record<string, string>; defaultName: string; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(defaultName.slice(0, 80));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function save() {
    setBusy(true);
    setError(false);
    const { page: _p, ...q } = query;
    const r = await fetch("/api/searches", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: name.trim(), query: q }) });
    setBusy(false);
    if (r.ok) onSaved(); else setError(true);
  }
  return (
    <Modal title="Save this search" onClose={onClose}>
      <p className="mt-2 text-sm text-ink-500">A saved search keeps the filters, not a frozen copy of the data. Open it again next month and you see whatever matches then.</p>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save(); }}>
        <input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoFocus aria-label="Name" />
        <button className="btn-primary" disabled={busy || !name.trim()}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Save</button>
      </form>
      {error && <p className="mt-2 text-sm text-rose-600">Couldn&apos;t save it. Please try again.</p>}
      <p className="mt-3 text-xs text-ink-400">Find your saved searches on the <Link href="/dashboard" className="font-semibold text-brand-700">dashboard</Link>.</p>
    </Modal>
  );
}

interface Progress { total: number; done: number; scored: number; under50: number; finished: boolean }

function AuditDialog({ query, onClose }: { query: Record<string, string>; onClose: () => void }) {
  const [limit, setLimit] = useState(100);
  const [preview, setPreview] = useState<{ toAudit: number; alreadyAudited: number; left: number; allowance: number } | null>(null);
  const [batch, setBatch] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (batch) return;
    const ctl = new AbortController();
    setPreview(null);
    const t = setTimeout(() => {
      fetch("/api/audits", { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ query, limit, preview: true }) })
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) setError(d.error === "choose_country" ? "Pick your country first." : d.error === "nothing_to_audit" ? "None of these results have their own website to audit." : "Couldn't check these results.");
          else { setError(null); setPreview(d); }
        }).catch(() => {});
    }, 250);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [query, limit, batch]);

  useEffect(() => {
    if (!batch) return;
    let stop = false;
    const tick = async () => {
      const r = await fetch(`/api/audits/${batch}`);
      if (r.ok) {
        const d: Progress = await r.json();
        setProgress(d);
        if (d.finished) return;
      }
      if (!stop) setTimeout(tick, 4000);
    };
    tick();
    return () => { stop = true; };
  }, [batch]);

  async function start() {
    setStarting(true);
    const r = await fetch("/api/audits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query, limit }) });
    const d = await r.json().catch(() => ({}));
    setStarting(false);
    if (!r.ok) { setError(d.error === "no_audits_left" ? "You've used this month's website audits." : "Couldn't start the audits."); return; }
    if (!d.batch) { setError("Every website here was audited recently. Use the website score filter to see them."); return; }
    setBatch(d.batch);
  }

  const slowLink = (() => { const q = new URLSearchParams(query); q.delete("page"); q.delete("audited"); q.set("pagespeed_max", "49"); return `/search?${q}`; })();

  return (
    <Modal title="Run website audits" onClose={onClose}>
      {!batch ? (
        <>
          <p className="mt-2 text-sm text-ink-500">We score each business&apos;s own website with Google PageSpeed (mobile). Slow sites, scoring under 50, are your best leads for web, SEO and speed work. Sites audited in the last 90 days are skipped, so you never pay twice.</p>
          <label className="mt-4 flex items-center gap-2 text-sm text-ink-700">
            Audit up to
            <input type="number" className="input w-24 py-1.5" min={1} max={5000} value={limit} onChange={(e) => setLimit(Math.max(1, Math.min(5000, Number(e.target.value) || 1)))} />
            websites from these results
          </label>
          <div className="mt-4 rounded-xl bg-ink-50 p-4 text-sm">
            {error ? <p className="text-rose-600">{error}</p> : preview ? (
              <dl className="space-y-1.5">
                <div className="flex justify-between"><dt className="text-ink-500">Websites to audit</dt><dd className="font-bold tabular-nums text-ink-950">{nf.format(preview.toAudit)}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-500">Audits left this month</dt><dd className="tabular-nums">{nf.format(preview.left)} of {nf.format(preview.allowance)}</dd></div>
              </dl>
            ) : <span className="flex items-center gap-2 text-ink-500"><Loader2 className="h-4 w-4 animate-spin" /> Checking these results…</span>}
          </div>
          <button className="btn-primary mt-5 w-full py-3" disabled={!preview || !preview.toAudit || starting} onClick={start}>
            {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gauge className="h-4 w-4" />} Start {preview ? nf.format(preview.toAudit) : ""} audits
          </button>
        </>
      ) : (
        <div className="mt-4 text-sm">
          {progress ? (
            <>
              <div className="h-2 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }} /></div>
              <p className="mt-3 text-ink-700">
                {progress.finished ? "Audited" : "Auditing"} {nf.format(progress.done)} of {nf.format(progress.total)} websites: {nf.format(progress.scored)} scored, <b className="text-rose-600">{nf.format(progress.under50)} scored under 50</b>.
                {progress.under50 > 0 && " Those are your best leads."}
              </p>
              <p className="mt-2 text-xs text-ink-400">Each check takes Google a few seconds. You can close this window; audits keep running.</p>
              <Link href={slowLink} className="btn-primary mt-5 w-full py-3" onClick={onClose}>Show websites scoring under 50</Link>
            </>
          ) : <span className="flex items-center gap-2 text-ink-500"><Loader2 className="h-4 w-4 animate-spin" /> Starting…</span>}
        </div>
      )}
    </Modal>
  );
}
