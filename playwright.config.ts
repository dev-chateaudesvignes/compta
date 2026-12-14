import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { SESSION } from "./tests/e2e/outils";

// Mot de passe de l'app (APP_PASSWORD) et secrets lus dans .env.local (non versionné), comme pour l'app.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// Les tests tournent sur la BASE DE TEST (CLAUDE.md §7) : un serveur de dev à part, port 3100, branché sur
// AIRTABLE_BASE_ID_TEST (dossier de build .next-test, pour cohabiter avec le `npm run dev` habituel sur 3000).
// Refus de démarrer si la base de test n'est pas définie ou si c'est la base de travail.
const baseTest = process.env.AIRTABLE_BASE_ID_TEST;
if (!baseTest || baseTest === process.env.AIRTABLE_BASE_ID) {
  throw new Error("AIRTABLE_BASE_ID_TEST manquant ou égal à AIRTABLE_BASE_ID : les tests ne tournent que sur la base de test.");
}
const PORT_TEST = 3100;
const baseURL = process.env.BASE_URL ?? `http://localhost:${PORT_TEST}`;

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
  // Réutilise le serveur de test déjà lancé sur 3100 (lancé par ces tests : base de test) ; sinon en démarre un.
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: `npx next dev -p ${PORT_TEST}`,
        url: baseURL,
        reuseExistingServer: true,
        timeout: 120_000,
        env: { NEXT_DIST_DIR: ".next-test", AIRTABLE_BASE_ID: baseTest },
      },
});
