import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le CRM interne (Atomic CRM, open source, licence MIT) est servi tel quel
  // depuis public/crm. Ses données vivent dans un projet Supabase séparé
  // (« Shlomo CRM »), pas dans la base du site.
  async rewrites() {
    return [{ source: "/crm", destination: "/crm/index.html" }];
  },
  async headers() {
    // En-têtes de sécurité sur tout le site : la page ne peut pas être affichée dans le cadre d'un autre site
    // (pas de faux bouton posé sur la signature du mandat), le navigateur ne devine pas le type d'un fichier,
    // et l'adresse complète (qui porte les liens secrets) ne part jamais vers un autre site.
    const securite = [
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    ];
    return [
      { source: "/:path*", headers: securite },
      {
        source: "/crm/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
