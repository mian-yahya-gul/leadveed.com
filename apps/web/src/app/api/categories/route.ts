import { NextRequest, NextResponse } from "next/server";
import { api } from "@/lib/api";

/** Lead counts per category for the industry picker (optionally one country). */
export async function GET(req: NextRequest) {
  const country = req.nextUrl.searchParams.get("country");
  const qs = country && /^[A-Za-z]{2}$/.test(country) ? `?country=${country}` : "";
  try {
    const data = await api(`/v1/categories${qs}`, { userId: null });
    return NextResponse.json(data, { headers: { "cache-control": "public, max-age=600" } });
  } catch {
    return NextResponse.json({ country: null, counts: {} });
  }
}
