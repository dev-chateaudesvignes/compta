import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next ne recrée pas AGENTS.md à la racine (la consigne est dans .claude/CLAUDE.md)
  agentRules: false,
  // Serveur de test (Playwright, base de test) à côté du `npm run dev` habituel : dossier de build séparé.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  cacheComponents: true,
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
