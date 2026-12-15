import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le CRM interne (Atomic CRM, open source, licence MIT) est servi tel quel
  // depuis public/crm. Ses données vivent dans un projet Supabase séparé
  // (« Shlomo CRM »), pas dans la base du site.
  async rewrites() {
    return [{ source: "/crm", destination: "/crm/index.html" }];
  },
  async redirects() {
    // Ancien parcours (fiche, repreneurs, mandat sur trois pages), remplacé par /explore où tout se passe sur un seul écran.
    // Ses pages gardaient leur propre copie du mandat ; on renvoie les vieux liens vers le parcours actuel.
    const vers = (source: string, cle: string) => [
      { source, has: [{ type: "query" as const, key: cle, value: "(?<n>.+)" }], destination: "/explore?q=:n", permanent: false },
      { source, destination: "/", permanent: false },
    ];
    // L'ancienne adresse shlomo-ai.vercel.app renvoie vers shlomo.uk, avec le chemin et les paramètres (liens de suivi déjà envoyés compris).
    // Les appels /api restent servis sur place : tâches planifiées et réception des courriels ne doivent jamais suivre une redirection.
    const ancienne = { source: "/:chemin((?!api/|_next/).*)", has: [{ type: "host" as const, value: "shlomo-ai.vercel.app" }], destination: "https://shlomo.uk/:chemin", permanent: false };
    // Article retiré le 15 déc. 2026 (trop loin du métier de Shlomo) : son adresse, déjà signalée à Bing, mène au blog.
    const retire = { source: "/blog/biggest-us-acquisitions-2026", destination: "/blog", permanent: true };
    return [ancienne, retire, ...vers("/dossier", "q"), ...vers("/repreneurs", "siren"), ...vers("/mandat", "siren")];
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
