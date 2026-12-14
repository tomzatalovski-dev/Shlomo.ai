import { ImageResponse } from "next/og";

/** Image d'aperçu quand un lien vers shlomo.uk est collé dans un courriel, LinkedIn, WhatsApp ou Slack. Charte « l'encre et le papier ». */
export const alt = "Shlomo AI — Selling your business has never been this simple";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#ffffff", padding: "72px 80px", color: "#131c33" }}>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>
          Shlomo<span style={{ color: "#6b7280", marginLeft: 10 }}>AI</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.08, letterSpacing: -2 }}>Selling your business has never been this simple.</div>
          <div style={{ display: "flex", fontSize: 32, color: "#4b5563", marginTop: 28 }}>Shlomo finds the companies with a real reason to buy yours.</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#6b7280" }}>shlomo.uk</div>
      </div>
    ),
    size,
  );
}
