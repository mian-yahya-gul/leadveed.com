import { ImageResponse } from "next/og";

export const alt = "LeadVeed: B2B leads with phone, website and quality scores";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Share image for every page (social cards, chat previews and AI answer cards). */
export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center",
        padding: 80, background: "linear-gradient(135deg, #07081a 0%, #1e1b4b 100%)", color: "white", fontFamily: "sans-serif" }}>
        <div style={{ fontSize: 40, fontWeight: 700, color: "#a5b4fc" }}>LeadVeed</div>
        <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.1, marginTop: 24, maxWidth: 980 }}>
          Find the businesses that need what you sell.
        </div>
        <div style={{ fontSize: 32, marginTop: 32, color: "#cbd5e1" }}>
          80M+ businesses in 256 countries · phones, websites, quality scores · 100 free leads a month
        </div>
      </div>
    ),
    size,
  );
}
