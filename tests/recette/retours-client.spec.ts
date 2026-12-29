import { aLaMain, enregistrer, expect, fait, journal, ouvrir, table, test, trouver } from "./outils";
import type { Page } from "@playwright/test";

// Retours de Guillaume du 27/12/2026 (decisions.md, 28/12/2026).

/** Texte sans espaces insécables. */
const lu = (s: string | null) => (s ?? "").replace(/\s/g, " ");
const propose = async (page: Page, champ: string) => lu(await page.getByLabel(champ, { exact: true }).getAttribute("placeholder"));
const ligne = (page: Page, libelle: string) => page.locator("table.synthese tr").filter({ has: page.getByRole("cell", { name: libelle, exact: true }) }).filter({ has: page.locator("td:nth-child(2)") });

/** Bon d'orge avec calibrage : net 10 000, calibré 9 000, orgettes 1 000. */
async function bonOrge(champs: Record<string, unknown> = {}) {
  const s = await trouver("Synthèse", "Clé", "Orge d'hiver-2026");
  return aLaMain("Livraisons", { "N° BL": "TEST-NET", Date: "2026-07-01", Synthèse: [s.id], "Poids brut (kg)": 10000, "Impuretés (%)": 0, "Poids net (kg)": 10000, "Calibrage (%)": 90, "Poids calibré (kg)": 9000, "Orgettes (kg)": 1000, ...champs });
}
const relire = async (id: string) => (await table("Livraisons")).find((l) => l.id === id)!.fields;

test("R-01 poids brut et impuretés corrigés : net, calibré et orgettes recalculés et enregistrés", async ({ page }) => {
  const id = await bonOrge();
  await ouvrir(page, `/livraisons/${id}/modifier`);
  await expect(page.getByLabel("Poids net", { exact: true })).toHaveValue("10000");
  await page.getByLabel("Poids brut").fill("30 000");
  await page.getByLabel("Impuretés").fill("5");
  for (const [champ, valeur] of [["Poids net", "28 500"], ["Poids calibré", "25 650"], ["Orgettes", "2 850"]]) {
    await expect(page.getByLabel(champ, { exact: true })).toHaveValue("");
    expect(await propose(page, champ)).toBe(valeur);
  }
  await enregistrer(page).click();
  await expect(fait(page)).toHaveText("Livraison modifiée");
  expect(await relire(id)).toMatchObject({ "Poids brut (kg)": 30000, "Impuretés (%)": 5, "Poids net (kg)": 28500, "Poids calibré (kg)": 25650, "Orgettes (kg)": 2850 });
});

test("R-02 poids net retapé : gardé quand le poids brut change ensuite", async ({ page }) => {
  const id = await bonOrge();
  await ouvrir(page, `/livraisons/${id}/modifier`);
  await page.getByLabel("Poids net", { exact: true }).fill("9 800");
  await page.getByLabel("Poids brut").fill("11 000");
  await expect(page.getByLabel("Poids net", { exact: true })).toHaveValue("9 800");
  expect(await propose(page, "Poids calibré")).toBe("8 820");
  await enregistrer(page).click();
  await expect(fait(page)).toHaveText("Livraison modifiée");
  expect(await relire(id)).toMatchObject({ "Poids brut (kg)": 11000, "Poids net (kg)": 9800, "Poids calibré (kg)": 8820, "Orgettes (kg)": 980 });
});

test("R-03 bon de la coopérative (net différent du calcul) : gardé si on corrige autre chose ou si on remet le poids brut", async ({ page }) => {
  const id = await bonOrge({ "Poids net (kg)": 9900, "Poids calibré (kg)": 8910, "Orgettes (kg)": 990 });
  await ouvrir(page, `/livraisons/${id}/modifier`);
  await page.getByLabel("Poids brut").fill("12000");
  await expect(page.getByLabel("Poids net", { exact: true })).toHaveValue("");
  await page.getByLabel("Poids brut").fill("10 000");
  await expect(page.getByLabel("Poids net", { exact: true })).toHaveValue("9900");
  await page.getByLabel("Humidité").fill("13");
  await enregistrer(page).click();
  await expect(fait(page)).toHaveText("Livraison modifiée");
  expect(await relire(id)).toMatchObject({ "Poids net (kg)": 9900, "Poids calibré (kg)": 8910, "Orgettes (kg)": 990, "Humidité (%)": 13 });
  const ecrits = (await journal()).filter((e) => e.table === "Livraisons");
  expect(ecrits).toHaveLength(1);
  expect(Object.keys(ecrits[0].corps as object), "seule l'humidité est écrite").toHaveLength(1);
});

test("R-04 poids brut vidé ou illisible : case en rouge, rien n'est écrit", async ({ page }) => {
  const id = await bonOrge();
  for (const faux of ["", "abc", "0"]) {
    await ouvrir(page, `/livraisons/${id}/modifier`);
    await page.getByLabel("Poids brut").fill(faux);
    await enregistrer(page).click();
    await expect(page.getByLabel("Poids brut")).toHaveAttribute("aria-invalid", "true");
  }
  expect(await relire(id)).toMatchObject({ "Poids brut (kg)": 10000, "Poids net (kg)": 10000 });
});

test("R-05 Prestations replié : Bonus TSA visible s'il existe ; total = cultures + Bonus TSA", async ({ page }) => {
  await ouvrir(page, "/?campagne=2025-2026");
  await expect(page.getByRole("button", { name: "Prestations", exact: true })).toHaveAttribute("aria-expanded", "false");
  const nombres = async (l: string) => (await ligne(page, l).locator("td").allInnerTexts()).slice(1).map((t) => Number(t.replace(/[^\d,-]/g, "").replace(",", ".")) || 0);
  const [[total, ...cultures], [tsa]] = [await nombres("Total prestations"), await nombres("Autres travaux Bonus TSA")];
  expect(tsa).toBe(-243);
  expect(Math.abs(cultures.reduce((a, b) => a + b, 0) + tsa - total), "écart d'arrondi seulement").toBeLessThanOrEqual(3);

  await ouvrir(page, "/?campagne=2019-2020"); // pas de Bonus TSA cette année-là
  await expect(ligne(page, "Total prestations")).toHaveCount(1);
  await expect(ligne(page, "Autres travaux Bonus TSA")).toHaveCount(0);
});

test("R-06 grain non vendu : livré − vendu ; plus vendu que livré = négatif ; absent du prévisionnel", async ({ page }) => {
  const s = await trouver("Synthèse", "Clé", "Colza-2026");
  await aLaMain("Synthèse", { "Quantité vendue (t)": (s.fields["Tonnage livré (t)"] as number) + 10 }, s.id);
  await ouvrir(page, "/?campagne=2025-2026");
  const cellules = (await ligne(page, "Grain non vendu (t)").locator("td").allInnerTexts()).map(lu);
  expect(cellules).toContain("52,558");
  expect(cellules).toContain("-10,000");
  await ouvrir(page, "/previsionnel?campagne=2025-2026");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("prévisionnel");
  await expect(page.getByText("Grain non vendu")).toHaveCount(0);
});

test("R-07 la barre du haut reste visible sur tous les écrans, menu Campagne utilisable en bas de page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 500 });
  for (const e of ["/?campagne=2024-2025", "/historique", "/livraisons?campagne=2024-2025", "/ventes?campagne=2024-2025", "/achats?campagne=2024-2025", "/usages?campagne=2024-2025", "/admin", "/livraisons/nouvelle?culture=ble"]) {
    await ouvrir(page, e);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY), e).toBeGreaterThan(100);
    await expect(page.getByRole("navigation", { name: "Menu principal" }), e).toBeInViewport({ ratio: 1 });
  }
  await ouvrir(page, "/?campagne=2024-2025");
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.getByRole("button", { name: "Campagne" }).click();
  await page.getByRole("option", { name: "2023 / 2024" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("2023 / 2024");
});

test("R-08 en-têtes de tableau : sous la barre du haut, jamais cachés derrière", async ({ page }) => {
  for (const largeur of [1440, 1000]) {
    await page.setViewportSize({ width: largeur, height: 500 });
    await ouvrir(page, "/historique");
    await page.locator(".tableau-historique tbody tr").nth(8).scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 200));
    const [barre, entete] = await page.evaluate(() => [document.querySelector(".barre")!.getBoundingClientRect().bottom, document.querySelector(".tableau-historique th")!.getBoundingClientRect().top]);
    expect(entete, `${largeur} px`).toBeGreaterThanOrEqual(barre - 1);
  }
});

test("R-09 Historique : chaque campagne = sa Synthèse, au total et par culture", async ({ page }) => {
  await ouvrir(page, "/historique");
  const LIGNES = ["Total chiffre d'affaires", "Total intrants", "Marge brute", "Total prestations", "Total frais généraux", "Résultat avant impôts"];
  const releve = async () =>
    Object.fromEntries((await page.locator(".tableau-historique tbody tr").all().then((l) => Promise.all(l.map((tr) => tr.locator("td").allInnerTexts())))).map(([nom, ...v]) => [nom, v.map(lu)]));
  const total = await releve();
  await page.getByRole("button", { name: "Colza", exact: true }).click();
  await expect(page.getByRole("img", { name: "Intrants par campagne – Colza" })).toBeVisible();
  const colza = await releve();
  expect(Object.keys(total).length).toBeGreaterThanOrEqual(12);
  for (const nom of ["2013 / 2014", "2019 / 2020", "2024 / 2025", "2025 / 2026"]) {
    await ouvrir(page, `/?campagne=${nom.replace(" / ", "-")}`);
    const entetes = (await page.locator("table.synthese th").allInnerTexts()).map((t) => t.trim());
    for (const [i, l] of LIGNES.entries()) {
      const cellules = (await ligne(page, l).locator("td").allInnerTexts()).map(lu);
      expect(cellules[1], `${nom} ${l}`).toBe(total[nom][i]);
      expect(cellules[entetes.indexOf("Colza")], `${nom} ${l} colza`).toBe(colza[nom][i]);
    }
  }
});

test("R-10 Historique : survol, campagne gardée dans les liens, téléphone", async ({ page }) => {
  await ouvrir(page, "/historique?campagne=2023-2024");
  await page.locator("figure").first().locator(".cible").first().hover();
  for (const f of await page.locator("figure .lecture").allInnerTexts()) expect(lu(f)).toMatch(/^2013 \/ 2014 : /);
  await page.getByRole("link", { name: "Compte réel" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("2023 / 2024");
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrir(page, "/historique");
  await page.getByRole("button", { name: "Blé", exact: true }).click();
  await expect(page.getByRole("button", { name: "Blé", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(2);
});
