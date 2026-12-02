import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { isCheckout } from "@/lib/plans";

/**
 * Redirect target on the public site. Behind the reverse proxy, req.url is the internal
 * address (http://localhost:3000), so build absolute URLs from the configured site URL.
 */
function site(req: NextRequest, path: string): URL {
  const fwdHost = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const fwdProto = req.headers.get("x-forwarded-proto") ?? "https";
  const base = process.env.NEXT_PUBLIC_SITE_URL
    || (fwdHost && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(fwdHost) ? `${fwdProto}://${fwdHost}` : req.url);
  return new URL(path, base);
}

/** Send a signed-in user to the checkout page for a plan (signing in first if needed). */
export async function GET(req: NextRequest) {
  const plan = req.nextUrl.searchParams.get("plan") ?? "";
  if (!isCheckout(plan)) return NextResponse.redirect(site(req, "/pricing?error=checkout"));
  const session = await auth();
  const uid = (session?.user as { id?: string } | undefined)?.id;
  if (!uid) return NextResponse.redirect(site(req, `/login?next=${encodeURIComponent(`/api/checkout?plan=${plan}`)}`));
  return NextResponse.redirect(site(req, `/checkout?plan=${plan}`));
}
