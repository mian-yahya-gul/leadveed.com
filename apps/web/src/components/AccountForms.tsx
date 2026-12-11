"use client";
import { useState } from "react";
import { Check, Copy, KeyRound, Loader2, Trash2 } from "lucide-react";
import type { Brand } from "@/lib/types";

export function BrandingForm({ initial, enabled }: { initial: Brand; enabled: boolean }) {
  const [b, setB] = useState<Brand>(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const field = (k: keyof Brand, label: string, placeholder: string, max = 200) => (
    <label className="block">
      <span className="label">{label}</span>
      <input className="input" value={b[k] ?? ""} placeholder={placeholder} maxLength={max}
        onChange={(e) => { setB({ ...b, [k]: e.target.value }); setState("idle"); }} />
    </label>
  );
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("saving");
    const r = await fetch("/api/me/brand", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...b, color: b.color || "" }) });
    setState(r.ok ? "saved" : "error");
  }
  return (
    <form onSubmit={save} className="mt-5 grid gap-4 sm:grid-cols-2">
      {field("name", "Agency or business name", "Acme Growth", 80)}
      {field("website", "Website", "acmegrowth.com")}
      {field("email", "Email", "hello@acmegrowth.com")}
      {field("phone", "Phone", "+92 300 1234567", 40)}
      <label className="block sm:col-span-2">
        <span className="label">Note for your client (optional)</span>
        <textarea className="input min-h-[80px]" maxLength={400} value={b.note ?? ""} placeholder="e.g. 120 dental clinics in Chicago whose websites load slowly on phones."
          onChange={(e) => { setB({ ...b, note: e.target.value }); setState("idle"); }} />
      </label>
      <label className="flex items-center gap-3">
        <span className="label mb-0">Accent colour</span>
        <input type="color" value={b.color || "#4f46e5"} onChange={(e) => { setB({ ...b, color: e.target.value }); setState("idle"); }}
          className="h-9 w-14 cursor-pointer rounded-lg border border-ink-200" aria-label="Accent colour" />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={state === "saving"}>{state === "saving" && <Loader2 className="h-4 w-4 animate-spin" />} Save branding</button>
        {state === "saved" && <span className="flex items-center gap-1 text-sm text-emerald-600"><Check className="h-4 w-4" /> Saved</span>}
        {state === "error" && <span className="text-sm text-rose-600">Check the colour and try again.</span>}
      </div>
      {!enabled && <p className="text-xs text-ink-500 sm:col-span-2">You can save this now. Shareable pages show it on Pro and Agency; on the free plan they say “Made with LeadVeed”.</p>}
    </form>
  );
}

interface Key { id: number; name: string; prefix: string; created_at: string; last_used_at: string | null }

export function ApiKeys({ initial, mcpUrl, apiUrl }: { initial: Key[]; mcpUrl: string; apiUrl: string }) {
  const [keys, setKeys] = useState(initial);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await fetch("/api/keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: name.trim() || "My key" }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setError(d.message ?? "Couldn't create a key."); return; }
    setFresh(d.key);
    setKeys([{ id: d.id, name: d.name, prefix: d.prefix, created_at: d.created_at, last_used_at: null }, ...keys]);
    setName("");
  }
  async function remove(id: number) {
    await fetch(`/api/keys/${id}`, { method: "DELETE" });
    setKeys(keys.filter((k) => k.id !== id));
  }
  const shown = fresh ?? "lvk_YOUR_KEY";
  return (
    <div className="mt-5">
      <form onSubmit={create} className="flex flex-col gap-2 sm:flex-row">
        <input className="input" placeholder="Key name, e.g. Claude or Cursor" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-label="Key name" />
        <button className="btn-primary shrink-0" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Create a key</button>
      </form>
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
      {fresh && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
          <p className="font-semibold text-amber-900">Copy your key now. We only keep a fingerprint of it, so it can&apos;t be shown again.</p>
          <CopyLine text={fresh} />
        </div>
      )}
      {keys.length > 0 ? (
        <ul className="mt-4 divide-y divide-ink-100 rounded-xl border border-ink-100">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="min-w-0">
                <span className="font-medium text-ink-900">{k.name}</span> <span className="font-mono text-xs text-ink-400">{k.prefix}…</span>
                <span className="block text-xs text-ink-400">Created {new Date(k.created_at).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" })} · {k.last_used_at ? `last used ${new Date(k.last_used_at).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" })}` : "never used"}</span>
              </span>
              <button onClick={() => remove(k.id)} className="btn-ghost btn-sm text-rose-600" aria-label={`Delete ${k.name}`}><Trash2 className="h-3.5 w-3.5" /> Delete</button>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-sm text-ink-500">No keys yet.</p>}

      <div className="mt-6 space-y-4 text-sm">
        <div>
          <p className="font-semibold text-ink-900">Claude Code</p>
          <CopyLine text={`claude mcp add --transport http leadveed ${mcpUrl} --header "Authorization: Bearer ${shown}"`} />
        </div>
        <div>
          <p className="font-semibold text-ink-900">Cursor, Windsurf and other MCP apps (mcp.json)</p>
          <CopyLine block text={JSON.stringify({ mcpServers: { leadveed: { url: mcpUrl, headers: { Authorization: `Bearer ${shown}` } } } }, null, 2)} />
        </div>
        <div>
          <p className="font-semibold text-ink-900">REST API</p>
          <CopyLine text={`curl -H "Authorization: Bearer ${shown}" "${apiUrl}/v1/search?country=PK&q=dentist&real_website=true"`} />
          <p className="mt-1 text-xs text-ink-500">Also: <code>/v1/leads/:id</code>, <code>POST /v1/leads/unlock</code>, <code>POST /v1/export</code> (csv, xlsx or html), <code>POST /v1/audits</code>, <code>/v1/me</code>.</p>
        </div>
      </div>
    </div>
  );
}

function CopyLine({ text, block }: { text: string; block?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-1.5 flex items-start gap-2 rounded-lg bg-ink-950 p-3 text-xs text-ink-100">
      <code className={`min-w-0 flex-1 break-all font-mono ${block ? "whitespace-pre-wrap" : ""}`}>{text}</code>
      <button type="button" aria-label="Copy" className="shrink-0 rounded p-1 hover:bg-white/10"
        onClick={() => { navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
