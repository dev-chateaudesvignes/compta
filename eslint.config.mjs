import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // Build du serveur de test (Playwright, base de test).
    ".next-test/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Maquettes exportées (HTML + runtime minifié) : pas du code de l'app.
    "docs/**",
  ]),
]);

export default eslintConfig;
