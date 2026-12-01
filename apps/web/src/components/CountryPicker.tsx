"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Globe2, Loader2 } from "lucide-react";
import { countryName, flag, nf } from "@/lib/format";

/** Free accounts work in one country: pick it once, change it later on the account page. */
export function CountryPicker({ countries, current, compact }: { countries: { country: string; n: number }[]; current?: string | null; compact?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(current ?? countries[0]?.country ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/me/country", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ country: value }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.message ?? "Couldn't save your country. Please try again."); return; }
      router.refresh();
    } finally { setBusy(false); }
  }

  const form = (
    <div className={`flex flex-col gap-2 sm:flex-row ${compact ? "" : "mt-6 w-full max-w-md"}`}>
      <select className="input" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Your country">
        {countries.map((c) => <option key={c.country} value={c.country}>{flag(c.country)} {countryName(c.country)} · {nf.format(c.n)} businesses</option>)}
      </select>
      <button className="btn-primary shrink-0" disabled={busy || !value || value === current} onClick={save}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} {current ? "Change country" : "Open this country"}
      </button>
    </div>
  );
  if (compact) return <div>{form}{error && <p className="mt-2 text-xs text-rose-600">{error}</p>}</div>;
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Globe2 className="h-6 w-6" /></span>
      <h2 className="mt-5 text-xl font-bold text-ink-950">Choose your country to begin</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-ink-500">The free plan covers one country. Pick the market you sell into and the database opens on it. You can change it later on your account page. Paid plans search every country at once.</p>
      {form}
      {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
    </div>
  );
}
