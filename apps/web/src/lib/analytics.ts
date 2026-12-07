/**
 * Google Analytics 4, loaded only after the visitor accepts analytics cookies.
 * The measurement ID comes from NEXT_PUBLIC_GA_ID at build time; with no ID set, nothing loads
 * and no cookie banner is shown.
 */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";

export const CONSENT_KEY = "lv_analytics_consent";
/** Fired on window to reopen the cookie choice (footer "Cookie settings" link). */
export const OPEN_CONSENT_EVENT = "lv:open-cookie-settings";

type Gtag = (...args: unknown[]) => void;

/** Send a GA4 event. Does nothing when GA isn't configured or the visitor hasn't opted in. */
export function track(name: string, params: Record<string, string | number | boolean | undefined> = {}) {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (gtag) gtag("event", name, params);
}
