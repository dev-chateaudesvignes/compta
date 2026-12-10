// Usage : node --env-file=.env.local capture.mjs <chemin ex. /livraisons?campagne=2024-2025> <sortie.png> [largeur]
import { chromium } from "@playwright/test";
const [, , chemin, sortie, largeur = "1440"] = process.argv;
const base = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(largeur), height: 900 } });
await page.goto(base + "/connexion");
await page.locator('input[type="password"]').fill(process.env.APP_PASSWORD);
await page.locator('button[type="submit"], button').first().click();
await page.waitForURL((u) => !u.pathname.startsWith("/connexion"));
await page.goto(base + chemin, { waitUntil: "networkidle" });
await page.screenshot({ path: sortie, fullPage: true });
await browser.close();
console.log("ok", sortie);
