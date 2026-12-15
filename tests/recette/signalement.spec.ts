import type { Page } from "@playwright/test";
import { bandeau, enregistrer, expect, fautes, ouvrir, table, test } from "./outils";

// Bouton « Un problème, une remarque ? » : ce qui arrive dans le bug tracker.
const bouton = (page: Page) => page.getByRole("button", { name: "Un problème, une remarque ?" });
const fenetre = (page: Page) => page.getByRole("dialog");
const envoyer = (page: Page) => fenetre(page).getByRole("button", { name: "Envoyer" });
const texte = (page: Page) => page.getByLabel("Explication", { exact: true });
const merci = (page: Page) => expect(fenetre(page)).toContainText("votre message est envoyé");
async function remplir(page: Page, type: string, message: string) {
  await bouton(page).click();
  await page.getByRole("radio", { name: type, exact: true }).check();
  await texte(page).fill(message);
}

test("bug sur un formulaire : page proposée, bon type, saisie du formulaire gardée", async ({ page }) => {
  await ouvrir(page, "/livraisons/nouvelle?campagne=2025-2026");
  await page.getByLabel("N° BL").fill("ABC");
  await remplir(page, "Problème", "Le poids\nne s'enregistre pas \"du tout\" !");
  await expect(page.getByLabel("Page", { exact: true })).toHaveValue("Nouvelle livraison");
  await envoyer(page).dblclick();
  await merci(page);
  await fenetre(page).getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page.getByLabel("N° BL")).toHaveValue("ABC");
  const l = await table("Signalements");
  expect(l).toHaveLength(1);
  expect(l[0].fields).toMatchObject({ Message: "[BUG] Le poids ne s'enregistre pas \"du tout\" !", Contexte: "Livraisons › Nouvelle livraison", Source: "signalé", Environnement: "test", Statut: "Nouveau" });
  expect(l[0].fields["Détails"]).toContain("Page ouverte : /livraisons/nouvelle?campagne=2025-2026");
  expect(l[0].fields["Détails"]).toContain("Base : Farm TEST");
});

test("remarque générale ; chiffre douteux sur une autre page", async ({ page }) => {
  await ouvrir(page, "/ventes");
  await remplir(page, "Remarque", "Écrire plus gros");
  await page.getByLabel("Page", { exact: true }).selectOption("Tout le site (général)");
  await envoyer(page).click();
  await merci(page);
  await page.keyboard.press("Escape");
  await remplir(page, "Chiffre faux", "Le total du blé");
  await expect(page.getByLabel("Page", { exact: true })).toHaveValue("Liste des ventes");
  await page.getByLabel("Page", { exact: true }).selectOption("Synthèse (compte réel)");
  await envoyer(page).click();
  await merci(page);
  expect((await table("Signalements")).map((x) => [x.fields["Message"], x.fields["Contexte"]])).toEqual([
    ["[REMARQUE] Écrire plus gros", "Tout le site (général)"],
    ["[CHIFFRE À VÉRIFIER] Le total du blé", "Synthèse › Synthèse (compte réel)"],
  ]);
});

test("vide : deux messages, rien d'envoyé ; message gardé en fermant et en changeant de page", async ({ page }) => {
  await ouvrir(page, "/");
  await bouton(page).click();
  await envoyer(page).click();
  await expect(page.getByText("Choisissez une réponse.")).toBeVisible();
  await expect(page.getByText("Écrivez votre message.")).toBeVisible();
  await texte(page).fill("à moitié");
  await fenetre(page).getByRole("button", { name: "Annuler" }).click();
  await page.getByRole("link", { name: "Achats", exact: true }).click();
  await expect(page.locator("h1:visible")).toContainText("Achats");
  await bouton(page).click();
  await expect(texte(page)).toHaveValue("à moitié");
  await expect(page.getByLabel("Page", { exact: true })).toHaveValue("Liste des achats et stock");
  expect(await table("Signalements")).toHaveLength(0);
});

test("bug tracker en panne : message gardé, 2e envoi bon ; même message plus tard : noté, pas de doublon", async ({ page }) => {
  await ouvrir(page, "/usages");
  await remplir(page, "Problème", "Bloqué");
  await fautes([{ table: "Signalements", mode: "500", fois: 99 }]);
  await envoyer(page).click();
  await expect(fenetre(page).getByRole("alert")).toContainText("n'est pas parti");
  await expect(texte(page)).toHaveValue("Bloqué");
  await fautes([]);
  await envoyer(page).click();
  await merci(page);
  await page.keyboard.press("Escape");
  await remplir(page, "Problème", "Bloqué");
  await envoyer(page).click();
  await merci(page);
  const l = (await table("Signalements")).filter((x) => x.fields["Source"] === "signalé");
  expect(l).toHaveLength(1);
  expect(l[0].fields["Détails"]).toContain("Signalé de nouveau");
});

test("absent avant la connexion ; ne cache pas « Enregistrer », même sur téléphone", async ({ page, browser, baseURL }) => {
  const x = await browser.newContext({ baseURL });
  const p = await x.newPage();
  await p.goto("/connexion");
  await expect(p.getByLabel("Mot de passe")).toBeVisible();
  await expect(bouton(p)).toHaveCount(0);
  await x.close();
  await page.setViewportSize({ width: 390, height: 800 });
  for (const url of ["/livraisons/nouvelle?campagne=2025-2026", "/ventes/nouvelle", "/achats/nouvel", "/usages/nouvel", "/admin/parcelles/nouvelle"]) {
    await ouvrir(page, url);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const [e, b] = [(await enregistrer(page).last().boundingBox())!, (await bouton(page).boundingBox())!];
    expect(e.y + e.height, url).toBeLessThanOrEqual(b.y);
  }
  await enregistrer(page).last().click();
  await expect(bandeau(page)).toBeVisible();
  await bouton(page).click();
  await page.screenshot({ path: "test-results/signalement-telephone.png" });
  await expect(envoyer(page)).toBeInViewport({ ratio: 1 });
});
