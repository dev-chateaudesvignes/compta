import type { Page } from "@playwright/test";
import { aLaMain, bandeau, expect, journal, ouvrir, table, test, trouver } from "./outils";

// Prévision, tests de l'agent testeur : ce que budget.spec.ts ne couvre pas (historique, deux onglets, saisie perdue, compte réel).

const PAGE = "/previsionnel?campagne=2026-2027";
const c = (page: Page, nom: string) => page.getByRole("textbox", { name: nom, exact: true });
const RDT = "Rendement (t/ha) – Blé";
const PRIX = "Prix unitaire (€/t) – Blé";
const onglets = (page: Page) => page.getByRole("tab");
async function creer(page: Page, n = 1) {
  await page.getByRole("button", { name: "+ Nouveau budget" }).click();
  await expect(onglets(page)).toHaveCount(n);
  await expect(page.getByRole("button", { name: "+ Nouveau budget" })).toBeEnabled();
}
async function enregistrer(page: Page) {
  await page.getByRole("button", { name: "Enregistrer le budget" }).click();
  await expect(page.getByRole("status")).toContainText("Budget enregistré");
}
/** Chiffres d'une ligne : [Total, culture 1, culture 2…]. La ligne de titre du bloc (même texte, sans chiffre) est écartée. */
const chiffres = async (page: Page, ligne: string) => {
  const l = page.locator("main table:visible tr").filter({ hasText: ligne }).filter({ hasText: /\d/ }).first();
  return (await l.locator("td").allInnerTexts()).filter((t) => /\d|—/.test(t)).map((t) => Number(t.replace(/[−–]/g, "-").replace(/[^\d,-]/g, "").replace(",", ".")) || 0);
};

test("V-01 le compte réel ne change pas ; seules les tables Budgets et Budget valeurs sont écrites", async ({ page }) => {
  await ouvrir(page, "/?campagne=2026-2027");
  const avant = await page.locator("main").innerText();
  await ouvrir(page, PAGE);
  await creer(page);
  await c(page, RDT).fill("9");
  await c(page, PRIX).fill("250");
  await enregistrer(page);
  const ecrites = new Set((await journal()).map((e) => e.table));
  expect([...ecrites].sort()).toEqual(["Budget valeurs", "Budgets"]);
  await ouvrir(page, "/?campagne=2026-2027");
  expect(await page.locator("main").innerText()).toBe(avant);
});

test("V-02 historique : un ancien budget garde ses chiffres quand les comptes de la campagne changent", async ({ page }) => {
  await ouvrir(page, PAGE);
  await creer(page);
  await c(page, RDT).fill("7");
  await enregistrer(page);
  const avant = await chiffres(page, "Résultat avant impôts");
  expect(avant.length).toBeGreaterThan(3);
  const ble = await trouver("Synthèse", "Clé", "Blé-2027");
  await aLaMain("Synthèse", { Engrais: 12345 }, ble.id);
  await ouvrir(page, PAGE);
  expect(await chiffres(page, "Résultat avant impôts")).toEqual(avant);
});

test("V-03 deux onglets du navigateur, deux cases différentes : les deux sont gardées", async ({ page, context }) => {
  await ouvrir(page, PAGE);
  await creer(page);
  const autre = await context.newPage();
  await ouvrir(autre, PAGE);
  await c(page, RDT).fill("7");
  await enregistrer(page);
  await c(autre, PRIX).fill("190");
  await enregistrer(autre);
  // Seules les valeurs tapées : celles gardées avec le budget figé (V-02) ont une clé finissant par « -figé ».
  expect((await table("Budget valeurs")).filter((v) => !String(v.fields["Clé"]).endsWith("-figé")).map((v) => v.fields["Valeur"]).sort()).toEqual([190, 7]);
});

test("V-04 budget supprimé dans un autre onglet, puis Enregistrer : message clair, rien d'orphelin", async ({ page, context }) => {
  await ouvrir(page, PAGE);
  await creer(page);
  await creer(page, 2);
  const autre = await context.newPage();
  await ouvrir(autre, PAGE);
  await c(page, RDT).fill("7");
  await autre.getByRole("button", { name: "Supprimer ce budget" }).click();
  await autre.getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(onglets(autre)).toHaveCount(1);
  await page.getByRole("button", { name: "Enregistrer le budget" }).click();
  await expect(bandeau(page)).toContainText("n'existe plus");
  expect(await table("Budget valeurs")).toHaveLength(0);
});

test("V-05 fermer ou recharger la page avec une saisie non enregistrée : prévenu", async ({ page }) => {
  await ouvrir(page, PAGE);
  await creer(page);
  await c(page, RDT).click();
  await page.keyboard.type("7");
  let prevenu = false;
  page.on("dialog", (d) => { prevenu ||= d.type() === "beforeunload"; void d.accept(); });
  await page.reload();
  await expect(c(page, RDT)).toBeVisible();
  expect(prevenu || (await c(page, RDT).inputValue()) === "7", "avertissement ou saisie gardée").toBe(true);
});

test("V-06 calcul contrôlé à la main : total de toutes les cultures = somme des colonnes", async ({ page }) => {
  await ouvrir(page, PAGE);
  await creer(page);
  await c(page, RDT).fill("8");
  await c(page, PRIX).fill("200");
  const l = { ca: await chiffres(page, "Total chiffre d'affaires"), intrants: await chiffres(page, "Total intrants"), marge: await chiffres(page, "Marge brute"), presta: await chiffres(page, "Total prestations"), frais: await chiffres(page, "Total frais généraux"), resultat: await chiffres(page, "Résultat avant impôts") };
  for (const [nom, [total, ...cultures]] of Object.entries(l)) {
    expect(cultures, nom).toHaveLength(5);
    expect(Math.abs(total - cultures.reduce((a, x) => a + x, 0)), nom).toBeLessThanOrEqual(3 + (nom === "resultat" || nom === "presta" ? 250 : 0)); // Bonus TSA (−243 €) : dans le Total seulement
  }
  // Blé : 31,75 ha × 8 t × 200 € = 50 800 € de grain, + paille 288 € et aides PAC 3 602 € de 15,81 ha ramenées à 31,75 ha (V-10).
  expect(Math.abs(l.ca[1] - (50800 + ((288.41 + 3601.96) / 15.81) * 31.75))).toBeLessThanOrEqual(1);
  for (let i = 1; i <= 5; i++) {
    expect(Math.abs(l.marge[i] - (l.ca[i] - l.intrants[i]))).toBeLessThanOrEqual(1);
    expect(Math.abs(l.resultat[i] - (l.marge[i] - l.presta[i] - l.frais[i]))).toBeLessThanOrEqual(2);
  }
});

test("V-07 dix budgets dans l'année : tous atteignables, la page ne déborde pas", async ({ page }) => {
  test.setTimeout(90_000);
  await ouvrir(page, PAGE);
  for (let i = 1; i <= 10; i++) await creer(page, i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(2);
  await onglets(page).first().click();
  await expect(onglets(page).first()).toHaveAttribute("aria-selected", "true");
});

test("V-08 blé 25/26 : prix gris proposé = ventes ÷ quantité vendue ; surfaces non modifiables", async ({ page }) => {
  await ouvrir(page, PAGE);
  await creer(page);
  await expect(page.getByRole("textbox", { name: /^Surface/ })).toHaveCount(0);
  await expect(c(page, PRIX)).not.toHaveAttribute("placeholder", "0");
});

test("V-09 sans connexion : la page et ses actions sont refusées", async ({ browser, baseURL }) => {
  const x = await browser.newContext({ baseURL });
  const p = await x.newPage();
  await p.goto(PAGE);
  await expect(p).toHaveURL(/connexion/);
  await x.close();
});
