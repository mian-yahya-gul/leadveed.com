import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** PNG app icon (512x512) for directories and home screens that don't take SVG. */
export default function AppleIcon() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a74ff"/><stop offset="1" stop-color="#4a30d0"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#g)"/><path d="M8 9.5 L14.2 22.5 L16.9 16.9" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M17.5 15.6 L20.6 9.5" stroke="#cdfb4f" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="23.6" cy="21.6" r="2.6" fill="#cdfb4f"/></svg>`;
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element
    <img width={512} height={512} alt="" src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} />,
    size,
  );
}
