import { expect, test, type Page } from "@playwright/test";
import { compter, lister, nettoyerLivraisons } from "./airtable-test";
import { ligneDe, nombreFr, ouvrirOnglet, pasDePlantage, surveillerErreurs, tableauAvec } from "./outils";

// Formulaire Livraison : création, erreurs, doublon, modification, suppression — relus dans la BASE DE TEST.
// Recette CLAUDE.md §7 (Livraison). Les bons créés s'appellent TEST-AUTO-… et sont supprimés à la fin.

test.describe.configure({ mode: "serial" });

const BON = `TEST-AUTO-${Date.now()}`;
const NOUVELLE = "/livraisons/nouvelle?campagne=2024-2025&culture=ble";
const FORMULE_BON = `{N° BL}="${BON}"`;

const tonnageBle = async () => {
  const [s] = await lister("Synthèse", `{Clé}="Blé-2025"`);
  return s.fields["Tonnage livré (t)"] as number;
};

const enregistrer = (page: Page) => page.getByRole("button", { name: /^Enregistrer/ });
/** Ouvre la page et attend que React ait pris la main (sinon une case remplie trop tôt est remise à zéro). */
const ouvrir = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
};

test.beforeAll(async () => {
  await nettoyerLivraisons();
});
test.afterAll(async () => {
  await nettoyerLivraisons();
});

test("champs obligatoires vides : cases en rouge, bandeau, rien n'est écrit", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  const avant = await compter("Livraisons");
  await ouvrir(page, NOUVELLE);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nouvelle livraison");
  await expect(page.getByText("Campagne 2024 / 2025")).toBeVisible();
  await expect(page.getByRole("button", { name: "Blé" })).toHaveAttribute("aria-pressed", "true");
  // Date du jour proposée.
  await expect(page.getByLabel("Date")).toHaveValue(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }));

  await enregistrer(page).click();
  await expect(page.getByRole("alert").first()).toHaveText("3 champs obligatoires sont vides ou à 0 : corrigez les cases en rouge.");
  for (const [champ, message] of [
    ["N° BL", "Indiquez le n° du bon."],
    ["Poids brut", "Le poids brut ne peut pas être vide ou à 0."],
    ["Poids net", "Le poids net ne peut pas être vide ou à 0."],
  ]) {
    await expect(page.getByLabel(champ, { exact: true })).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(message)).toBeVisible();
  }
  expect(await compter("Livraisons")).toBe(avant);
  await pasDePlantage(page, erreurs);
});

test("créer : poids net proposé, champ rattaché, double clic = un seul bon, Synthèse à jour", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  const tonnageAvant = await tonnageBle();
  await ouvrir(page, NOUVELLE);

  // Champs du blé (maquette) : pas de calibrage ni d'orgettes.
  await expect(page.getByLabel("Germés")).toBeVisible();
  await expect(page.getByLabel("Calibrage")).toHaveCount(0);

  await page.getByLabel("N° BL").fill(BON);
  await page.getByLabel("Poids brut").fill("24 840");
  await page.getByLabel("Impuretés").fill("1");
  await expect(page.getByLabel("Poids net")).toHaveAttribute("placeholder", nombreFr("24 592"));
  await page.getByLabel("Humidité").fill("12,5");
  await page.getByLabel("Poids spécifique").fill("82,8");
  const champ = page.getByLabel("Champ (facultatif)");
  const options = await champ.locator("option").allTextContents();
  expect(options[0]).toBe("Aucun champ");
  expect(options.length).toBeGreaterThan(1);
  await champ.selectOption({ index: 1 });
  const nomChamp = options[1].split(" — ")[0];
  await page.getByLabel("Observations").fill("[TEST-AUTO] création");

  await enregistrer(page).dblclick();
  await expect(page.getByRole("status").filter({ hasText: "Livraison enregistrée" })).toBeVisible();
  await expect(page.locator(".recap")).toContainText(BON);
  await expect(page.locator(".recap")).toContainText(nomChamp);
  await expect(page.locator(".recap")).toContainText(nombreFr("24 592 kg"));

  // Relu dans Airtable : un seul bon, valeurs et liens justes.
  const bons = await lister("Livraisons", FORMULE_BON);
  expect(bons).toHaveLength(1);
  const f = bons[0].fields;
  expect(f["Poids brut (kg)"]).toBe(24840);
  expect(f["Impuretés (%)"]).toBe(1);
  expect(f["Poids net (kg)"]).toBe(24592);
  expect(f["Humidité (%)"]).toBe(12.5);
  expect(f["Poids spécifique (kg/hl)"]).toBe(82.8);
  expect(f["Observations"]).toBe("[TEST-AUTO] création");
  const [syn] = await lister("Synthèse", `{Clé}="Blé-2025"`);
  expect(f["Synthèse"]).toEqual([syn.id]);
  expect((f["Assolement"] as string[]).length).toBe(1);
  // Rollup de la Synthèse mis à jour (+ 24,592 t).
  await expect.poll(tonnageBle).toBeCloseTo(tonnageAvant + 24.592, 3);
  await pasDePlantage(page, erreurs);
});

test("n° de bon déjà enregistré : refusé, rien n'est écrit", async ({ page }) => {
  await ouvrir(page, NOUVELLE);
  await page.getByLabel("N° BL").fill(BON);
  await page.getByLabel("Poids brut").fill("1000");
  await enregistrer(page).click();
  await expect(page.getByText(/Ce n° de bon est déjà enregistré/)).toBeVisible();
  await expect(page.getByLabel("N° BL")).toHaveAttribute("aria-invalid", "true");
  expect(await compter("Livraisons", FORMULE_BON)).toBe(1);
});

test("modifier : seuls les champs changés sont écrits", async ({ page }) => {
  const [avant] = await lister("Livraisons", FORMULE_BON);
  await ouvrir(page, `/livraisons/${avant.id}/modifier`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Modifier la livraison");
  await expect(page.getByLabel("N° BL")).toHaveValue(BON);
  await expect(page.getByLabel("Humidité")).toHaveValue("12,5");
  await page.getByLabel("Humidité").fill("13");
  await enregistrer(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Livraison modifiée" })).toBeVisible();

  const [apres] = await lister("Livraisons", FORMULE_BON);
  expect(apres.id).toBe(avant.id);
  expect(apres.fields["Humidité (%)"]).toBe(13);
  expect({ ...apres.fields, "Humidité (%)": 12.5 }).toEqual(avant.fields);
});

test("modifier le poids brut ou les impuretés : le poids net est recalculé et enregistré", async ({ page }) => {
  const [avant] = await lister("Livraisons", FORMULE_BON);
  await ouvrir(page, `/livraisons/${avant.id}/modifier`);
  const net = page.getByLabel("Poids net");
  await expect(net).toHaveValue("24592");
  await page.getByLabel("Poids brut").fill("30 000");
  await page.getByLabel("Impuretés").fill("5");
  await expect(net).toHaveValue("");
  await expect(net).toHaveAttribute("placeholder", nombreFr("28 500"));
  await enregistrer(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Livraison modifiée" })).toBeVisible();
  const [apres] = await lister("Livraisons", FORMULE_BON);
  expect(apres.fields["Poids net (kg)"]).toBe(28500);
});

test("supprimer : « Non, garder » garde, « Oui, supprimer » supprime", async ({ page }) => {
  await page.goto("/livraisons?campagne=2024-2025");
  await ouvrirOnglet(page, "Blé");
  const ligne = ligneDe(tableauAvec(page, "N° BL"), BON);
  await expect(ligne).toHaveCount(1);

  await ligne.getByRole("button", { name: `Actions pour le bon ${BON}` }).click();
  await page.getByRole("menuitem", { name: "Supprimer" }).click();
  await expect(page.getByRole("alertdialog")).toContainText(BON);
  await page.getByRole("button", { name: "Non, garder" }).last().click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  expect(await compter("Livraisons", FORMULE_BON)).toBe(1);

  await ligne.getByRole("button", { name: `Actions pour le bon ${BON}` }).click();
  await page.getByRole("menuitem", { name: "Supprimer" }).click();
  await page.getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(ligne).toHaveCount(0);
  expect(await compter("Livraisons", FORMULE_BON)).toBe(0);
});
