import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next ne recrée pas AGENTS.md à la racine (la consigne est dans .claude/CLAUDE.md)
  agentRules: false,
  // Serveur de test (Playwright, base de test) à côté du `npm run dev` habituel : dossier de build séparé.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  cacheComponents: true,
  // L'app ne s'affiche pas dans la page d'un autre site (clics détournés), et ne lui donne pas ses adresses.
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
  ],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
