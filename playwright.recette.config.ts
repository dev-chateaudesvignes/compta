import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/**
 * Recette « utilisateur maladroit, pannes, base abîmée » sur un FAUX Airtable en mémoire (tests/recette/) :
 * aucune lecture ni écriture dans les vraies bases. Un test en échec = un bug (voir le bug tracker).
 *   npx playwright test -c playwright.recette.config.ts [-g "L-02"]
 * Demande une sauvegarde logs/sauvegardes/farm_test_*.json (ou RECETTE_SAUVEGARDES=<dossier>).
 * BASE_URL défini = serveurs déjà lancés à la main.
 */
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const baseURL = process.env.BASE_URL ?? "http://localhost:3150";
export default defineConfig({
  testDir: "tests/recette",
  outputDir: "test-results/recette",
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 6_000 },
  reporter: [["list"]],
  use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, baseURL, locale: "fr-FR", screenshot: "only-on-failure" },
  webServer: process.env.BASE_URL
    ? undefined
    : [
        { command: "node tests/recette/faux-airtable.cjs", url: "http://127.0.0.1:3160/_journal", reuseExistingServer: true },
        {
          command: "npx next dev -p 3150",
          url: `${baseURL}/connexion`,
          reuseExistingServer: true,
          timeout: 120_000,
          env: { NEXT_DIST_DIR: ".next-test", AIRTABLE_MODE: "test", BUG_TOKEN: "faux", BUG_BASE_ID: "appFAUXBUGTRACKER", // détournés vers le faux Airtable, comme le reste
            NODE_OPTIONS: `--require ${process.cwd()}/tests/recette/detourner.cjs` },
        },
      ],
});
