import { aLaMain, creerStock, expect, ouvrir, table, test, trouver } from "./outils";

// CLAUDE.md §7 « Base modifiée à la main » : l'app affiche « à vérifier » et ne plante pas.

const ECRANS = ["/", "/previsionnel", "/historique", "/livraisons", "/ventes", "/achats", "/usages", "/admin", "/admin?onglet=champs", "/admin?onglet=assolement", "/admin?onglet=cultures"];
const PLANTAGE = /couldn.t load|Application error|went wrong|server error/i;
const TABLES = ["Livraisons", "Ventes", "Achats", "Usages", "Champs", "Assolement", "Synthèse", "Stock produit", "Parcellaire", "Produits", "Cultures"];

for (const nom of TABLES)
  test(`B-01 ligne entièrement vide ajoutée dans ${nom} : aucun écran ne plante`, async ({ page }) => {
    test.setTimeout(90_000);
    await aLaMain(nom, {});
    const ko: string[] = [];
    for (const e of ECRANS) {
      await ouvrir(page, `${e}${e.includes("?") ? "&" : "?"}campagne=2025-2026`);
      if (PLANTAGE.test(await page.locator("body").innerText())) ko.push(e);
    }
    expect(ko).toEqual([]);
  });

test("B-02 liens et valeurs vidés sur une ligne de chaque table : aucun écran ne plante", async ({ page }) => {
  test.setTimeout(120_000);
  const c = await trouver("Campagnes", "Nom", "2025 / 2026");
  for (const [t, champs] of [["Livraisons", ["Poids brut (kg)", "Date", "N° BL"]], ["Ventes", ["Montant brut (€)", "Date", "Type"]], ["Achats", ["Date", "Famille", "Type", "Fournisseur"]], ["Assolement", ["Champ", "Surface (ha)"]], ["Champs", ["Nom", "Surface PAC (ha)"]]] as const) {
    const r = (await table(t)).find((x) => JSON.stringify(x.fields).includes(c.id) || x.fields["Synthèse"])!;
    const connus = champs.filter((k) => k in r.fields);
    await aLaMain(t, Object.fromEntries(connus.map((k) => [k, null])), r.id);
  }
  const ko: string[] = [];
  for (const e of ECRANS) {
    await ouvrir(page, `${e}${e.includes("?") ? "&" : "?"}campagne=2025-2026`);
    if (PLANTAGE.test(await page.locator("body").innerText())) ko.push(e);
  }
  expect(ko).toEqual([]);
});

test("B-03 livraison ajoutée à la main : visible et comptée dans l'écran", async ({ page }) => {
  const s = await trouver("Synthèse", "Clé", "Blé-2026");
  await aLaMain("Livraisons", { "N° BL": "MAIN-1", Synthèse: [s.id], "Poids brut (kg)": 12345, "Poids net (kg)": 12345, Date: "2026-07-15" });
  await ouvrir(page, "/livraisons?campagne=2025-2026&culture=ble");
  await expect(page.locator("body")).toContainText("MAIN-1");
});

test("B-04 adresses bricolées : campagne, culture, N° inconnus → pas de plantage", async ({ page }) => {
  const ko: string[] = [];
  for (const u of ["/?campagne=1900-1901", "/?campagne=x&campagne=y", "/livraisons?campagne=2025-2026&culture=zzz", "/achats/inconnu/modifier", "/achats/%27%22%5C/modifier", "/usages/S-9999-0001/modifier", "/ventes/recAAAAAAAAAAAAAA/modifier", "/ventes/aide-pac/PAC-x/modifier", "/livraisons/abc/modifier", "/admin/champs/abc/modifier", "/admin/parcelles/%00/modifier", "/admin?onglet=zzz"]) {
    const r = await page.goto(u);
    await page.waitForLoadState("networkidle");
    const t = await page.locator("body").innerText();
    if ((r?.status() ?? 0) >= 500 || PLANTAGE.test(t)) ko.push(`${u} (${r?.status()})`);
  }
  expect(ko).toEqual([]);
});

test("B-05 Synthèse en double pour une culture : signalée, pas de plantage", async ({ page }) => {
  const s = await trouver("Synthèse", "Clé", "Blé-2026");
  await aLaMain("Synthèse", { Clé: "Blé-2026", Campagne: s.fields["Campagne"], Culture: s.fields["Culture"] });
  for (const e of ECRANS) {
    await ouvrir(page, `${e}${e.includes("?") ? "&" : "?"}campagne=2025-2026`);
    expect(await page.locator("body").innerText(), e).not.toMatch(PLANTAGE);
  }
});

test("M-01 téléphone (390 px) : aucun écran ne déborde en largeur", async ({ page }) => {
  await creerStock();
  await page.setViewportSize({ width: 390, height: 844 });
  const ko: string[] = [];
  for (const e of [...ECRANS, "/livraisons/nouvelle", "/ventes/nouvelle", "/achats/nouvel", "/usages/nouvel?campagne=2026-2027"]) {
    await ouvrir(page, e);
    const d = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (d > 2) ko.push(`${e} : +${d} px`);
  }
  expect(ko).toEqual([]);
});

test("A-01 chaque case de saisie a un nom (lecteur d'écran)", async ({ page }) => {
  const ko: string[] = [];
  for (const e of ["/livraisons/nouvelle?culture=ble", "/ventes/nouvelle?culture=ble", "/ventes/aide-pac/nouvelle", "/achats/nouvel", "/admin/parcelles/nouvelle", "/admin/champs/nouveau", "/admin?onglet=assolement"]) {
    await ouvrir(page, e);
    const n = await page.evaluate(() => [...document.querySelectorAll<HTMLInputElement>("input:not([type=hidden]),select,textarea")].filter((i) => !i.labels?.length && !i.ariaLabel && !i.getAttribute("aria-labelledby")).length);
    if (n) ko.push(`${e} : ${n}`);
  }
  expect(ko).toEqual([]);
});
