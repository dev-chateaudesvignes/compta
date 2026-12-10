import { expect, test as setup } from "@playwright/test";
import { SESSION } from "./outils";

// Ouvre une session avec le mot de passe de l'app et la garde pour les autres tests (hors git).
setup("connexion", async ({ page }) => {
  const motDePasse = process.env.APP_PASSWORD;
  if (!motDePasse) throw new Error("APP_PASSWORD manquant (.env.local)");

  await page.goto("/connexion");
  await page.getByLabel("Mot de passe").fill(motDePasse);
  await page.getByRole("button", { name: "Entrer" }).click();
  await expect(page).toHaveURL(/\/(\?.*)?$/);
  await page.context().storageState({ path: SESSION });
});
