import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { SESSION } from "./tests/e2e/outils";

// Mot de passe de l'app (APP_PASSWORD) et secrets lus dans .env.local (non versionné), comme pour l'app.
// Les tests ne font que LIRE Airtable (via l'app) : aucune écriture.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const baseURL = process.env.BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  // Une page = plusieurs lectures Airtable (5 requêtes/s par base) : un seul navigateur à la fois.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL,
    locale: "fr-FR",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, storageState: SESSION },
      dependencies: ["setup"],
    },
  ],
  // Réutilise le `npm run dev` déjà lancé ; n'en démarre un que s'il n'y en a pas (et seulement en local).
  webServer: process.env.BASE_URL
    ? undefined
    : { command: "npm run dev", url: baseURL, reuseExistingServer: true, timeout: 120_000 },
});
