"use client";
import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { CONSENT_KEY, GA_ID, OPEN_CONSENT_EVENT, track } from "@/lib/analytics";

type Consent = "granted" | "denied" | null;
type W = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };

/** Cookie set by the sign-in callback (auth.ts) so the browser can report sign_up / login once. */
const AUTH_EVENT_COOKIE = "lv_auth_evt";

function loadGa() {
  const w = window as W;
  if (w.gtag) return;
  w.dataLayer = w.dataLayer || [];
  // gtag must push the `arguments` object itself, not an array.
  w.gtag = function gtag() { // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag("js", new Date());
  // Page views are sent by hand below so client-side navigation is counted too.
  w.gtag("config", GA_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(s);
}

/** Remove GA cookies after a visitor withdraws consent. */
function clearGaCookies() {
  const host = location.hostname.replace(/^www\./, "");
  for (const c of document.cookie.split(";")) {
    const name = c.split("=")[0].trim();
    if (name === "_ga" || name.startsWith("_ga_")) {
      for (const domain of ["", `; domain=.${host}`, `; domain=${host}`]) {
        document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
      }
    }
  }
}

function readAuthEvent(): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${AUTH_EVENT_COOKIE}=([^;]*)`));
  if (!m) return null;
  document.cookie = `${AUTH_EVENT_COOKIE}=; Max-Age=0; path=/`;
  return decodeURIComponent(m[1]);
}

/** Consent lives in localStorage; "open" means the visitor asked to see the choice again. */
const CHANGE = "lv:consent-change";
let reopened = false;
function subscribe(cb: () => void) {
  const reopen = () => { reopened = true; cb(); };
  window.addEventListener(OPEN_CONSENT_EVENT, reopen);
  window.addEventListener(CHANGE, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
    window.removeEventListener(CHANGE, cb);
    window.removeEventListener("storage", cb);
  };
}
function readConsent(): Consent | "open" {
  if (reopened) return "open";
  const v = localStorage.getItem(CONSENT_KEY);
  return v === "granted" || v === "denied" ? v : null;
}

export function Analytics() {
  // "server" during SSR and hydration, so the banner never flashes or mismatches.
  const state = useSyncExternalStore(subscribe, readConsent, () => "server" as const);
  const stored: Consent = state === "granted" || state === "denied" ? state : null;
  const consent = state === "open" ? null : stored;
  const pathname = usePathname();
  const sp = useSearchParams();
  const query = sp.toString();

  // Keep GA running while the choice is reopened, until the visitor actually picks "No thanks".
  const on = Boolean(GA_ID) && (consent === "granted" || (state === "open" && localStorage.getItem(CONSENT_KEY) === "granted"));

  useEffect(() => { if (on) loadGa(); }, [on]);

  // Page views, plus a `search` event for each search results page.
  useEffect(() => {
    if (!on) return;
    track("page_view", { page_location: location.href, page_path: pathname, page_title: document.title });
    if (pathname === "/search" && query) {
      const p = new URLSearchParams(query);
      track("search", {
        search_term: p.get("category") || p.get("q") || "",
        city: p.get("city") || undefined,
        country: p.get("country") || undefined,
      });
    }
    const auth = readAuthEvent();
    if (auth) {
      const [name, method] = auth.split(":");
      if (name === "sign_up" || name === "login") track(name, { method });
    }
  }, [on, pathname, query]);

  // Checkout clicks: every plan button links to /api/checkout?plan=..., which redirects to Whop.
  useEffect(() => {
    if (!on) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      const url = new URL(a.href, location.href);
      if (url.origin === location.origin && url.pathname === "/api/checkout") {
        track("begin_checkout", { plan: url.searchParams.get("plan") ?? "", provider: "whop" });
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [on]);

  function choose(v: "granted" | "denied") {
    localStorage.setItem(CONSENT_KEY, v);
    reopened = false;
    if (v === "denied") {
      clearGaCookies();
      // GA is already running in this tab; reload so it stops.
      if ((window as W).gtag) { location.reload(); return; }
    }
    window.dispatchEvent(new Event(CHANGE));
  }

  if (!GA_ID || state === "server" || consent !== null) return null;
  return (
    <div role="dialog" aria-live="polite" aria-label="Cookie choice"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl rounded-2xl border border-ink-200 bg-white p-4 shadow-xl sm:bottom-5 sm:p-5">
      <p className="text-sm leading-6 text-ink-700">
        Can we use Google Analytics cookies to see which pages help people? It doesn&apos;t give us your name or email, and we never use it for ads.{" "}
        <Link href="/privacy#analytics" className="font-medium text-brand-700 underline underline-offset-2">Details</Link>
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => choose("granted")} className="btn-primary px-5 py-2 text-sm">Allow</button>
        <button type="button" onClick={() => choose("denied")} className="btn-outline px-5 py-2 text-sm">No thanks</button>
      </div>
    </div>
  );
}

/** Footer link that reopens the cookie choice. Hidden when GA isn't configured. */
export function CookieSettingsLink({ className }: { className?: string }) {
  if (!GA_ID) return null;
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}>
      Cookie settings
    </button>
  );
}
