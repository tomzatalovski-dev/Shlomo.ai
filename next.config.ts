import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le CRM interne (Atomic CRM, open source, licence MIT) est servi tel quel
  // depuis public/crm. Ses données vivent dans un projet Supabase séparé
  // (« Shlomo CRM »), pas dans la base du site.
  async rewrites() {
    return [{ source: "/crm", destination: "/crm/index.html" }];
  },
  async headers() {
    return [
      {
        source: "/crm/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
