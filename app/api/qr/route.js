import QRCode from "qrcode";
import { fail } from "../../../lib/auth";

// Generates a crisp local SVG QR code (no third-party tracking API!)
export async function GET(req) {
  const raw = req.nextUrl.searchParams.get("url") || "";
  if (!raw || raw.length > 300) return fail("Invalid URL");

  let safeUrl;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return fail("Invalid URL protocol");
    }
    safeUrl = parsed.toString();
  } catch {
    return fail("Invalid URL");
  }

  try {
    const svg = await QRCode.toString(safeUrl, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 2,
      color: { dark: "#163a2b", light: "#ffffff" },
    });
    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return fail("QR generation failed", 500);
  }
}
