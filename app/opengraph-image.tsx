import { HOTE } from "@/lib/marque";
import { ImageResponse } from "next/og";
import { LOGO } from "@/app/composants/Logo";

/** Image d'aperçu quand un lien vers shlomo.uk est collé dans un courriel, LinkedIn, WhatsApp ou Slack. Charte « l'encre et le papier ». */
export const alt = "Shlomo AI — The first LLM that really helps you find a buyer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#ffffff", padding: "72px 80px", color: "#131c33" }}>
        <svg width={Math.round((72 * LOGO.largeur) / LOGO.hauteur)} height={72} viewBox={`0 0 ${LOGO.largeur} ${LOGO.hauteur}`}>
          <g transform={LOGO.repere} strokeWidth={36} strokeLinejoin="round">
            <path d={LOGO.cotes} fill={LOGO.violetFonce} stroke={LOGO.violetFonce} />
            <path d={LOGO.facade} fill={LOGO.violet} stroke={LOGO.violet} />
          </g>
          <path d={LOGO.nom} fill="#131c33" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.08, letterSpacing: -2 }}>The first LLM that really helps you find a buyer.</div>
          <div style={{ display: "flex", fontSize: 32, color: "#4b5563", marginTop: 28 }}>Shlomo finds the companies with a real reason to buy yours.</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#6b7280" }}>{HOTE}</div>
      </div>
    ),
    size,
  );
}
