import type { Page } from "@playwright/test";
import { aLaMain, bandeau, expect, fautes, journal, ouvrir, table, test, trouver } from "./outils";

// Compte d'exploitation prévisionnel (K-10) : ce que l'app écrit dans Budgets et Budget valeurs.

const PAGE = "/previsionnel?campagne=2026-2027";
const bouton = (page: Page) => page.getByRole("button", { name: "+ Nouveau budget" });
const onglets = (page: Page) => page.getByRole("tab");
const enregistrer = (page: Page) => page.getByRole("button", { name: "Enregistrer le budget" });
const c = (page: Page, nom: string) => page.getByRole("textbox", { name: nom, exact: true });
const deplier = (page: Page, bloc: string) => page.getByRole("button", { name: bloc, exact: true }).click();
const aujourdhui = new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });

async function creer(page: Page, n = 1) {
  await bouton(page).click();
  await expect(onglets(page)).toHaveCount(n);
  await expect(bouton(page)).toBeEnabled();
}
async function enregistre(page: Page) {
  await enregistrer(page).click();
  await expect(page.getByRole("status")).toContainText("Budget enregistré");
}
/** Valeurs en base d'un budget : « Clé Synthèse|Poste » → valeur. */
async function valeurs(nom: string) {
  const b = await trouver("Budgets", "Nom", nom);
  const s = new Map((await table("Synthèse")).map((x) => [x.id, x.fields["Clé"]]));
  return Object.fromEntries(
    (await table("Budget valeurs"))
      .filter((v) => (v.fields["Budget"] as string[])?.[0] === b.id)
      .map((v) => [`${s.get((v.fields["Synthèse"] as string[])?.[0]) ?? "Total"}|${v.fields["Poste"]}`, v.fields["Valeur"]]),
  );
}

test("K-10 depuis la Synthèse : campagne en cours, aucun budget au départ, rien d'écrit en ouvrant", async ({ page }) => {
  await ouvrir(page, "/");
  await page.getByRole("link", { name: "Compte d'exploitation prévisionnel" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Compte d'exploitation prévisionnel 2026 / 2027");
  await expect(onglets(page)).toHaveCount(0);
  expect(await journal()).toEqual([]);
  await creer(page);
  await expect(onglets(page).first()).toHaveText(`Budget du ${aujourdhui}`);
  await expect(page.getByRole("button", { name: "Supprimer ce budget" })).toHaveCount(0);
  const b = await trouver("Budgets", "Nom", `Budget du ${aujourdhui}`);
  expect(b.fields["Campagne"]).toEqual([(await trouver("Campagnes", "Nom", "2026 / 2027")).id]);
});

test("K-10 valeurs grises, saisie, totaux, enregistrement, case vidée", async ({ page }) => {
  await ouvrir(page, PAGE);
  await creer(page);
  // Blé 2025 / 2026 : 10 000 € pour 50 t vendues → 200 €/t ; rendement 6,49.
  await expect(c(page, "Prix unitaire (€/t) – Blé")).toHaveAttribute("placeholder", "200,00");
  await expect(c(page, "Rendement (t/ha) – Blé")).toHaveAttribute("placeholder", "6,49");
  await expect(page.getByRole("textbox", { name: /^Surface/ })).toHaveCount(0);
  await c(page, "Rendement (t/ha) – Blé").fill("7,5");
  await c(page, "Prix unitaire (€/t) – Blé").fill("180");
  await expect(page.locator("tr", { hasText: "Tonnage livré" }).locator("td").nth(2)).toHaveText("238,125"); // 31,75 ha × 7,5
  await deplier(page, "Chiffre d'affaires");
  await expect(page.locator("tr", { hasText: "Ventes nettes de grain" }).locator("td").nth(2)).toHaveText(/42\s863/);
  await deplier(page, "Intrants");
  await c(page, "Engrais – Blé").fill("6 200");
  await c(page, "Semences – Blé").fill("0");
  await deplier(page, "Prestations");
  await c(page, "Autres travaux Bonus TSA – Total").fill("-300");
  await expect(page.getByText("Modifications non enregistrées")).toBeVisible();
  await enregistre(page);
  const nom = `Budget du ${aujourdhui}`;
  expect(await valeurs(nom)).toEqual({ "Blé-2027|Rendement (t/ha)": 7.5, "Blé-2027|Prix unitaire (€/t)": 180, "Blé-2027|Engrais": 6200, "Blé-2027|Semences": 0, "Total|Bonus TSA": -300 });

  await c(page, "Engrais – Blé").fill("");
  await c(page, "Semences – Blé").fill("500");
  await page.getByLabel("Nom du budget").fill("Budget de mars");
  await enregistre(page);
  expect(await valeurs("Budget de mars")).toEqual({ "Blé-2027|Rendement (t/ha)": 7.5, "Blé-2027|Prix unitaire (€/t)": 180, "Blé-2027|Semences": 500, "Total|Bonus TSA": -300 });

  await ouvrir(page, PAGE);
  await expect(onglets(page)).toHaveText(["Budget de mars"]);
  await expect(c(page, "Rendement (t/ha) – Blé")).toHaveValue("7,5");
});

test("K-10 nouveau budget = copie du précédent, modifiable sans changer l'ancien ; suppression", async ({ page }) => {
  await ouvrir(page, PAGE);
  await creer(page);
  await c(page, "Rendement (t/ha) – Blé").fill("8");
  await bouton(page).click(); // pas encore enregistré : refusé
  await expect(bandeau(page)).toContainText("Enregistrez d'abord");
  await enregistre(page);
  await creer(page, 2);
  const deux = `Budget du ${aujourdhui} (2)`;
  await expect(onglets(page).nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(onglets(page).nth(1)).toHaveText(deux);
  await expect(c(page, "Rendement (t/ha) – Blé")).toHaveValue("8");
  await expect(c(page, "Rendement (t/ha) – Blé")).toHaveClass(/reprise/);
  await c(page, "Rendement (t/ha) – Blé").fill("9");

  // Changer d'onglet ou d'écran garde la saisie.
  await onglets(page).first().click();
  await expect(c(page, "Rendement (t/ha) – Blé")).toHaveValue("8");
  await page.getByRole("link", { name: "Compte réel" }).click();
  await expect(page.locator("h1:visible")).toHaveText(/Compte d'exploitation 2026/);
  await page.getByRole("link", { name: "Compte d'exploitation prévisionnel" }).locator("visible=true").click();
  await onglets(page).nth(1).click();
  await expect(c(page, "Rendement (t/ha) – Blé")).toHaveValue("9");
  await enregistre(page);
  expect((await valeurs(`Budget du ${aujourdhui}`))["Blé-2027|Rendement (t/ha)"]).toBe(8);
  expect((await valeurs(deux))["Blé-2027|Rendement (t/ha)"]).toBe(9);

  await page.getByRole("button", { name: "Supprimer ce budget" }).click();
  await page.getByRole("button", { name: "Non, garder" }).last().click();
  await expect(onglets(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Supprimer ce budget" }).click();
  await page.getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(onglets(page)).toHaveCount(1);
  expect(await table("Budgets")).toHaveLength(1);
  expect(await table("Budget valeurs")).toHaveLength(1);
  await expect(page.getByRole("button", { name: "Supprimer ce budget" })).toHaveCount(0);
});

test("K-10 erreurs : case rouge dans un bloc replié, rien n'est écrit", async ({ page }) => {
  await ouvrir(page, PAGE);
  await creer(page);
  await deplier(page, "Frais généraux");
  await c(page, "MSA – Blé").fill("12.5");
  await deplier(page, "Frais généraux");
  await c(page, "Rendement (t/ha) – Blé").fill("7");
  await page.getByLabel("Nom du budget").fill(" ");
  await enregistrer(page).click();
  await expect(bandeau(page)).toContainText("2 erreurs");
  await expect(page.getByText("Pas de point : écrivez 12,5.")).toBeVisible();
  await expect(page.getByText("Indiquez le nom du budget.")).toBeVisible();
  expect(await table("Budget valeurs")).toHaveLength(0);
});

test("K-10 pannes : création et enregistrement coupés, 2e clic : rien en double, rien de perdu", async ({ page }) => {
  test.setTimeout(120_000);
  await ouvrir(page, PAGE);
  await creer(page);
  await deplier(page, "Intrants");
  const noms = await page.getByRole("textbox", { name: / – (Blé|Colza)$/ }).evaluateAll((l) => l.map((x) => x.getAttribute("aria-label")!));
  for (const n of noms.slice(0, 24)) await c(page, n).fill("7");
  const n = noms.slice(0, 24).length;
  await fautes([{ method: "POST", table: "Budget valeurs", apres: 1, mode: "ecrit-puis-500", fois: 9 }]);
  await enregistrer(page).click();
  await expect(bandeau(page)).toContainText("arrêté en route");
  await fautes([]);
  await enregistre(page);
  expect(await table("Budget valeurs")).toHaveLength(n);

  for (const [t, apres] of [["Budgets", 0], ["Budget valeurs", 1]] as const) {
    const avant = (await table("Budgets")).length;
    await fautes([{ method: "POST", table: t, apres, mode: "ecrit-puis-500", fois: 9 }]);
    await bouton(page).click();
    await expect(bandeau(page)).toContainText("n'est pas terminé");
    await fautes([]);
    await bouton(page).click();
    await expect(onglets(page)).toHaveCount(avant + 1);
    expect(await table("Budgets")).toHaveLength(avant + 1);
    expect(await table("Budget valeurs")).toHaveLength(n * (avant + 1));
  }
});

test("K-10 double clic sur « + Nouveau budget » : un seul", async ({ page }) => {
  await ouvrir(page, PAGE);
  await bouton(page).dblclick();
  await expect(onglets(page)).toHaveCount(1);
  await page.waitForTimeout(1500);
  expect(await table("Budgets")).toHaveLength(1);
});

test("K-10 base modifiée à la main, campagnes anciennes, téléphone : aucun plantage", async ({ page }) => {
  await ouvrir(page, PAGE);
  await creer(page);
  const b = await trouver("Budgets", "Nom", `Budget du ${aujourdhui}`);
  await aLaMain("Budget valeurs", {});
  await aLaMain("Budget valeurs", { Budget: [b.id], Valeur: 5 });
  await aLaMain("Budgets", { Nom: null }, b.id);
  for (const url of [PAGE, "/previsionnel?campagne=2013-2014", "/previsionnel?campagne=inconnue"]) {
    await ouvrir(page, url);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("prévisionnel");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrir(page, PAGE);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(2);
});
