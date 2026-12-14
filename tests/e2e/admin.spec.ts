import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  cellule,
  cliquerAilleurs,
  lignes,
  menuPrincipal,
  nomRegex,
  pasDePlantage,
  surveillerErreurs,
  tableauAvec,
  textes,
} from "./outils";

// Écran Admin (docs/maquettes/Admin.dc.html + src/lib/calculs/admin.ts, décision du 10/12 « Écran Admin »).
// Chiffres réels de la base de travail (lus le 10/12/2026, mêmes que admin.donnees-reelles.ts ; Cultures relues
// dans Airtable le 10/12). Parcellaire : toutes les parcelles (39 · 88,66 ha), colonne « Champ » = champs de la
// campagne affichée. Lieux-dits par ordre alphabétique, le premier par défaut (la maquette ouvrait « En Combe
// Martin » : la décision du 10/12 prime). Propriétaires non vérifiés (données personnelles, pas dans les tests).
// LECTURE SEULE : aucun test ne déclenche une écriture ; les boutons d'écriture doivent être aria-disabled.

const URL_2425 = "/admin?campagne=2024-2025";
const URL_2526 = "/admin?campagne=2025-2026";

const ONGLETS = ["Parcellaire", "Champs", "Assolement", "Cultures"];

const LIEUX_DITS = [
  "Au Pommier", "Champ L'Hermite", "Champs Talin", "Charme St Foin", "Combe Chaudière", "En Combe Martin", "En Montant",
  "En Verfontaine", "En Voissière", "La Paule", "La Perrode", "Le Cerisier", "Le Faulot", "Le Puisot", "Le Village",
  "Les 80", "Les Courrières", "Les Noyeux", "Montsaulées", "Vignes Blanches",
];

/** Champs : nom, parcelles (ordre naturel), surface PAC. */
type Champ = [nom: string, parcelles: string[], pac: string];
const CHAMPS_2425: Champ[] = [
  ["Cerisier", ["ZB 35", "ZB 36", "ZB 102"], "7,40"],
  ["Charme St Foin", ["ZO 19"], "0,94"],
  ["Combe Martin", ["ZC 22", "ZC 24"], "21,00"],
  ["Combe Martin 0,58", ["ZC 21"], "0,58"],
  ["Courrières 2,09", ["ZC 56", "ZC 57", "ZC 60", "ZC 65"], "2,09"],
  ["Courrières 5,74", ["ZC 44", "ZC 45"], "5,74"],
  ["Faulot", ["ZH 10", "ZH 12"], "4,36"],
  ["Montant", ["ZA 03", "ZA 04"], "3,96"],
  ["Perrode", ["ZA 46"], "0,56"],
  ["Pommier", ["ZR 15", "ZR 16"], "6,58"],
  ["Puisot", ["ZC 07", "ZC 40"], "1,09"],
  ["Quatre Vingt", ["ZC 35", "ZC 36"], "3,64"],
  ["Verfontaine", ["ZK 29", "ZK 42"], "3,29"],
  ["Village", ["C 380"], "1,33"],
  ["Voissière", ["ZH 84"], "1,42"],
];
const CHAMPS_2526: Champ[] = [
  ["Autre (soja 2026)", [], "1,00"],
  ["Cerisier", ["ZB 35", "ZB 36", "ZB 102"], "7,40"],
  ["Combe Chaudière", ["ZE 9", "ZE 10"], "5,77"],
  ["Combe Martin", ["ZC 22", "ZC 24"], "21,00"],
  ["Combe Martin 0,58", ["ZC 21"], "0,58"],
  ["Combe Martin Guyard", ["Échange Guyard"], "2,36"],
  ["Courrières 2,09", ["ZC 56", "ZC 57", "ZC 60", "ZC 65"], "2,09"],
  ["Courrières 5,74", ["ZC 44", "ZC 45"], "5,74"],
  ["Faulot", ["ZH 10", "ZH 12"], "4,36"],
  ["Les Noyeux", ["C 59", "ZD 9"], "4,58"],
  ["Montant", ["ZA 03", "ZA 04"], "3,96"],
  ["Perrode", ["ZA 46"], "0,56"],
  ["Pommier", ["ZR 15", "ZR 16"], "6,58"],
  ["Puisot", ["ZC 07", "ZC 40"], "1,09"],
  ["Quatre Vingt", ["ZC 35", "ZC 36"], "3,64"],
  ["Verfontaine", ["ZK 29", "ZK 42"], "3,29"],
  ["Village", ["C 380"], "1,33"],
];

/** Assolement dans l'ordre attendu : ordre des cultures, puis surface décroissante. */
type LigneAssol = [champ: string, culture: string, surface: string];
const ASSOL_2425: LigneAssol[] = [
  ["Combe Martin", "Blé", "21,00"],
  ["Combe Martin 0,58", "Blé", "0,58"],
  ["Pommier", "Orge d'hiver", "6,58"],
  ["Faulot", "Orge d'hiver", "4,36"],
  ["Quatre Vingt", "Orge d'hiver", "3,64"],
  ["Puisot", "Orge d'hiver", "1,09"],
  ["Cerisier", "Colza", "7,40"],
  ["Montant", "Colza", "3,96"],
  ["Courrières 2,09", "Colza", "2,09"],
  ["Voissière", "Colza", "1,42"],
  ["Courrières 5,74", "Maïs", "5,74"],
  ["Charme St Foin", "Maïs", "0,94"],
  ["Verfontaine", "Jachère", "3,29"],
  ["Village", "Jachère", "1,33"],
  ["Perrode", "Jachère", "0,56"],
];
const ASSOL_2526: LigneAssol[] = [
  ["Cerisier", "Blé", "7,40"],
  ["Montant", "Blé", "3,96"],
  ["Combe Martin Guyard", "Blé", "2,36"],
  ["Courrières 2,09", "Blé", "2,09"],
  ["Combe Martin", "Orge d'hiver", "21,00"],
  ["Pommier", "Colza", "6,58"],
  ["Faulot", "Colza", "4,36"],
  ["Quatre Vingt", "Colza", "3,64"],
  ["Puisot", "Colza", "1,09"],
  ["Courrières 5,74", "Maïs", "5,74"],
  ["Combe Martin 0,58", "Maïs", "0,58"],
  ["Combe Chaudière", "Soja", "5,77"],
  ["Les Noyeux", "Soja", "4,58"],
  ["Autre (soja 2026)", "Soja", "1,00"],
  ["Verfontaine", "Jachère", "3,29"],
  ["Village", "Jachère", "1,33"],
  ["Perrode", "Jachère", "0,56"],
];

/** Cultures (Airtable, 10/12) : nom, couleur, mesures de livraison (null = ne se livre pas). */
const BASE = "Date · N° BL · Poids brut · Impuretés · Poids net · Humidité";
const OBS = "Observations";
const MES_ORGE = "Poids spécifique · Protéines · Calibrage · Poids calibré · Orgettes · Grêle";
const CULTURES: [nom: string, couleur: string, mesures: string | null][] = [
  ["Blé", "#C2410C", "Poids spécifique · Protéines · Germés · Variété · Ergot"],
  ["Orge d'hiver", "#2563EB", MES_ORGE],
  ["Orge de printemps", "#0891B2", MES_ORGE],
  ["Colza", "#CA8A04", "Poids spécifique · Grêle"],
  ["Maïs", "#A21CAF", ""],
  ["Tournesol", "#65A30D", ""],
  ["Soja", "#0D9488", ""],
  ["Luzerne", "#059669", ""],
  ["Jachère", "#6B7280", null],
];
const texteLivraison = (m: string | null) => (m === null ? "Pas de livraison" : [BASE, m, OBS].filter(Boolean).join(" · "));

// ---------- Sélecteurs ----------

const onglet = (page: Page, nom: string) =>
  page.getByRole("tablist", { name: "Rubriques" }).getByRole("tab", { name: nom, exact: true });

async function ouvrir(page: Page, nom: string) {
  await onglet(page, nom).click();
  await expect(onglet(page, nom)).toHaveAttribute("aria-selected", "true");
}

const groupeLieux = (page: Page) => page.getByRole("group", { name: "Choisir le lieu-dit" });
const lieu = (page: Page, nom: string) => groupeLieux(page).getByRole("button", { name: nom, exact: true });
async function choisirLieu(page: Page, nom: string) {
  await lieu(page, nom).click();
  await expect(lieu(page, nom)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(new RegExp(`^\\s*${nomRegex(nom)}\\s*$`));
}

const tabParcelles = (page: Page) => tableauAvec(page, "Fin de bail");
const tabChamps = (page: Page) => tableauAvec(page, "Campagnes");
const tabAssol = (page: Page) => tableauAvec(page, "Surface (ha)");
const tabCultures = (page: Page) => tableauAvec(page, "Champs de la livraison");

/** Lignes de données sans la ligne de total (vert foncé, « Total … »). */
const sansTotal = (t: Locator) => lignes(t).filter({ hasNotText: /^\s*Total (des champs|de l['’]assolement)/ });
const ligneTotal = (t: Locator) => lignes(t).filter({ hasText: /Total (des champs de la campagne|de l['’]assolement)/ });
const ligneParcelle = (page: Page, section: string) =>
  lignes(tabParcelles(page)).filter({ has: page.getByRole("cell", { name: section, exact: true }) });

/** Textes de la colonne n (1 = première) des lignes de données. */
const colonne = (t: Locator, n: number) => textes(sansTotal(t).locator(`td:nth-child(${n})`));

const boutonControle = (page: Page) => page.getByRole("button", { name: /Contrôle des surfaces/ });

async function ouvrirMenu(page: Page, libelle: string) {
  const b = page.getByRole("button", { name: libelle, exact: true });
  await b.click();
  await expect(b).toHaveAttribute("aria-expanded", "true");
  const menu = page.getByRole("menu");
  await expect(menu).toHaveCount(1);
  return menu;
}

/** Toutes les commandes d'écriture visibles sont inactives : aucun lien, aucun bouton actif. */
async function ecrituresInactives(page: Page, textesBoutons: (string | RegExp)[]) {
  for (const t of textesBoutons) {
    // Hors en-têtes de tableau (« Retirer » y est aussi, en texte pour lecteur d'écran).
    const b = page.locator("main").getByText(t, { exact: typeof t === "string" }).and(page.locator(":not(th *)"));
    await expect(b.first(), `« ${t} » visible`).toBeVisible();
    for (const x of await b.all()) {
      const porteur = x.locator("xpath=ancestor-or-self::*[@aria-disabled][1]");
      await expect(porteur, `« ${t} » inactif`).toHaveAttribute("aria-disabled", "true");
      await expect(x.locator("xpath=ancestor-or-self::a[@href]")).toHaveCount(0);
    }
  }
}

// ---------- Parcellaire ----------

test.describe("Admin — Parcellaire", () => {
  let erreurs: string[];

  test.beforeEach(async ({ page }) => {
    erreurs = surveillerErreurs(page);
    const r = await page.goto(URL_2425);
    expect(r?.status(), "statut HTTP de /admin").toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^\s*Admin\s*$/);
  });

  test.afterEach(async ({ page }) => {
    await pasDePlantage(page, erreurs);
  });

  test("menu Admin actif, campagne, 4 onglets dans l'ordre, Parcellaire par défaut", async ({ page }) => {
    await expect(menuPrincipal(page).getByRole("link", { name: "Admin" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2024 \/ 2025/);
    const tabs = page.getByRole("tablist", { name: "Rubriques" }).getByRole("tab");
    expect(await textes(tabs)).toEqual(ONGLETS);
    await expect(onglet(page, "Parcellaire")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator('[role="tab"][aria-selected="true"]')).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 2 })).toHaveText("Parcellaire");
    await expect(page.getByText(/^\s*39 parcelles · 88,66 ha\s*$/)).toBeVisible();
    await expect(page.getByText(/\[TEST\]/)).toHaveCount(0);
  });

  test("20 lieux-dits par ordre alphabétique ; Au Pommier par défaut", async ({ page }) => {
    const boutons = groupeLieux(page).getByRole("button");
    expect(await textes(boutons)).toEqual(LIEUX_DITS);
    await expect(groupeLieux(page).locator('[aria-pressed="true"]')).toHaveCount(1);
    await expect(lieu(page, "Au Pommier")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("heading", { level: 3 })).toHaveText("Au Pommier");
  });

  test("colonnes de la maquette ; Au Pommier : ZR 15 et ZR 16, Auvet, champ Pommier", async ({ page }) => {
    await expect(tabParcelles(page).getByRole("columnheader")).toHaveText(
      ["Section", "Commune", "Surface PAC (ha)", "Surface cadastre (ha)", "Propriétaire", "Fin de bail", "Champ", "Actions"].map(
        (t) => new RegExp(`^\\s*${t.replace(/[()]/g, "\\$&")}\\s*$`),
      ),
    );
    const t = tabParcelles(page);
    expect(await colonne(t, 1)).toEqual(["ZR 15", "ZR 16"]);
    expect(await colonne(t, 2)).toEqual(["Auvet", "Auvet"]);
    expect(await colonne(t, 3)).toEqual(["3,247", "3,366"]);
    expect(await colonne(t, 4)).toEqual(["3,247", "3,366"]);
    expect(await colonne(t, 6)).toEqual(["—", "—"]);
    expect(await colonne(t, 7)).toEqual(["Pommier", "Pommier"]);
  });

  test("Σ surfaces PAC de tous les lieux-dits = 88,66 ha ; 39 parcelles ; sections uniques", async ({ page }) => {
    const sections: string[] = [];
    let total = 0;
    for (const ld of LIEUX_DITS) {
      await choisirLieu(page, ld);
      const t = tabParcelles(page);
      sections.push(...(await colonne(t, 1)));
      total += (await colonne(t, 3)).reduce((a, s) => a + Number(s.replace(/\s/g, "").replace(",", ".")), 0);
    }
    expect(sections).toHaveLength(39);
    expect(new Set(sections).size).toBe(39);
    expect(total).toBeCloseTo(88.6647, 4);
  });

  test("surfaces à 3 décimales (4 si la donnée en a 4), cadastre absent « — », fin de bail", async ({ page }) => {
    await choisirLieu(page, "Le Faulot");
    const zh10 = ligneParcelle(page, "ZH 10").getByRole("cell");
    await expect(zh10.nth(2)).toHaveText(cellule("3,0466"));
    await expect(zh10.nth(3)).toHaveText(cellule("3,046"));
    await choisirLieu(page, "Champs Talin");
    await expect(ligneParcelle(page, "ZB 102").getByRole("cell").nth(2)).toHaveText(cellule("5,380"));
    await choisirLieu(page, "Les Noyeux");
    const zd9 = ligneParcelle(page, "ZD 9").getByRole("cell");
    await expect(zd9.nth(3)).toHaveText(cellule("—"));
    await expect(zd9.nth(5)).toHaveText(cellule("31/12/2034"));
    // Les Noyeux : champ de 2025 / 2026 seulement → « — (aucun) » en 2024 / 2025.
    await expect(zd9.nth(6)).toHaveText(/^\s*— \(aucun\)\s*$/);
    await choisirLieu(page, "Champ L'Hermite");
    await expect(ligneParcelle(page, "A 01").getByRole("cell").nth(5)).toHaveText(cellule("30/09/2014"));
    await choisirLieu(page, "En Combe Martin");
    const zc22 = ligneParcelle(page, "ZC 22").getByRole("cell");
    await expect(zc22.nth(2)).toHaveText(cellule("18,552"));
    await expect(zc22.nth(3)).toHaveText(cellule("18,372"));
    await expect(zc22.nth(6)).toHaveText(cellule("Combe Martin"));
    await expect(ligneParcelle(page, "ZC 21").getByRole("cell").nth(6)).toHaveText(cellule("Combe Martin 0,58"));
  });

  test("Échange Guyard : commune « à vérifier », sections dans l'ordre naturel", async ({ page }) => {
    await choisirLieu(page, "En Combe Martin");
    expect(await colonne(tabParcelles(page), 1)).toEqual(["Échange Guyard", "ZC 21", "ZC 22", "ZC 24"]);
    const eg = ligneParcelle(page, "Échange Guyard").getByRole("cell");
    await expect(eg.nth(1)).toHaveText(/^\s*à vérifier\s*$/);
    await expect(eg.nth(2)).toHaveText(cellule("2,360"));
    await expect(eg.nth(3)).toHaveText(cellule("—"));
    await choisirLieu(page, "Le Village");
    expect(await colonne(tabParcelles(page), 1)).toEqual(["C 199", "C 380"]);
  });

  test("menu ⋯ : parcelle liée à un champ = Supprimer bloqué avec la raison ; Modifier inactif", async ({ page }) => {
    await choisirLieu(page, "En Combe Martin");
    const menu = await ouvrirMenu(page, "Actions pour la parcelle ZC 22");
    const items = menu.getByRole("menuitem");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toHaveText(/^\s*Modifier\s*$/);
    for (const i of await items.all()) await expect(i).toHaveAttribute("aria-disabled", "true");
    await expect(items.nth(1)).toHaveText(/^\s*Supprimer\s*Rattachée au champ Combe Martin\s*$/);
    await expect(menu.locator("a[href]")).toHaveCount(0);
    await cliquerAilleurs(page);
    await expect(page.getByRole("menu")).toHaveCount(0);

    // Parcelle d'un champ d'une autre campagne seulement (2025 / 2026).
    const m2 = await ouvrirMenu(page, "Actions pour la parcelle Échange Guyard");
    await expect(m2.getByRole("menuitem").nth(1)).toHaveText(/Supprimer\s*Rattachée à un champ d[’']une autre campagne/);
    await cliquerAilleurs(page);

    // ZC 46 : dans aucun champ de 24/25 mais dans des champs plus anciens.
    await choisirLieu(page, "Les Courrières");
    await expect(ligneParcelle(page, "ZC 46").getByRole("cell").nth(6)).toHaveText(/^\s*— \(aucun\)\s*$/);
    const m3 = await ouvrirMenu(page, "Actions pour la parcelle ZC 46");
    await expect(m3.getByRole("menuitem").nth(1)).toHaveText(/Supprimer\s*Rattachée à un champ d[’']une autre campagne/);
    await cliquerAilleurs(page);
    await expect(page.getByText("Oui, supprimer")).toHaveCount(0);
  });

  test("seule C 199 peut être supprimée (raison absente), mais le bouton reste inactif", async ({ page }) => {
    const supprimables: string[] = [];
    for (const ld of LIEUX_DITS) {
      await choisirLieu(page, ld);
      for (const section of await colonne(tabParcelles(page), 1)) {
        const menu = await ouvrirMenu(page, `Actions pour la parcelle ${section}`);
        const supp = menu.getByRole("menuitem").nth(1);
        if (/^\s*Supprimer\s*$/.test((await supp.textContent()) ?? "")) supprimables.push(section);
        else await expect(supp, section).toHaveText(/^\s*Supprimer\s*Rattachée/);
        await expect(supp).toHaveAttribute("aria-disabled", "true");
        await cliquerAilleurs(page);
        await expect(page.getByRole("menu")).toHaveCount(0);
      }
    }
    expect(supprimables).toEqual(["C 199"]);
    await choisirLieu(page, "Le Village");
    await expect(ligneParcelle(page, "C 199").getByRole("cell").nth(6)).toHaveText(/^\s*— \(aucun\)\s*$/);
    await expect(page.getByText("Oui, supprimer")).toHaveCount(0);
  });

  test("« + Nouvelle parcelle » inactif", async ({ page }) => {
    await ecrituresInactives(page, ["+ Nouvelle parcelle"]);
  });

  test("lieu-dit gardé dans l'URL et au rechargement", async ({ page }) => {
    await choisirLieu(page, "Le Village");
    await expect(page).toHaveURL(/[?&]campagne=2024-2025(&|$)/);
    await expect(page).toHaveURL(/[?&]lieu=/);
    await page.reload();
    await expect(onglet(page, "Parcellaire")).toHaveAttribute("aria-selected", "true");
    await expect(lieu(page, "Le Village")).toHaveAttribute("aria-pressed", "true");
    expect(await colonne(tabParcelles(page), 1)).toEqual(["C 199", "C 380"]);
  });

  test("2025 / 2026 : la colonne Champ suit la campagne (Échange Guyard → Combe Martin Guyard)", async ({ page }) => {
    await page.goto(URL_2526 + "&lieu=" + "x-inconnu");
    // Lieu-dit inconnu dans l'URL : le premier.
    await expect(lieu(page, "Au Pommier")).toHaveAttribute("aria-pressed", "true");
    await choisirLieu(page, "En Combe Martin");
    await expect(ligneParcelle(page, "Échange Guyard").getByRole("cell").nth(6)).toHaveText(cellule("Combe Martin Guyard"));
    const menu = await ouvrirMenu(page, "Actions pour la parcelle Échange Guyard");
    await expect(menu.getByRole("menuitem").nth(1)).toHaveText(/Supprimer\s*Rattachée au champ Combe Martin Guyard/);
    await cliquerAilleurs(page);
    await choisirLieu(page, "Les Noyeux");
    await expect(ligneParcelle(page, "ZD 9").getByRole("cell").nth(6)).toHaveText(cellule("Les Noyeux"));
  });
});

// ---------- Champs ----------

async function verifierChamps(page: Page, attendu: Champ[], total: string, campagne: string) {
  await ouvrir(page, "Champs");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Champs");
  const t = tabChamps(page);
  await expect(t.getByRole("columnheader")).toHaveText([/^\s*Champ\s*$/, /^\s*Parcelles\s*$/, /^\s*Surface PAC \(ha\)\s*$/, /^\s*Campagnes\s*$/, /^\s*Actions\s*$/]);
  await expect(sansTotal(t)).toHaveCount(attendu.length);
  expect(await colonne(t, 1)).toEqual(attendu.map((c) => c[0]));
  expect(await colonne(t, 3)).toEqual(attendu.map((c) => c[2]));
  const pastilles = await sansTotal(t).evaluateAll((rs) =>
    rs.map((r) => [...r.querySelectorAll("td:nth-child(2) .pill2")].map((x) => (x.textContent ?? "").trim())),
  );
  expect(pastilles).toEqual(attendu.map((c) => c[1]));
  // Campagnes : plages « AAAA / AAAA → AAAA / AAAA » ; la campagne affichée est couverte.
  const camp = await sansTotal(t).evaluateAll((rs) =>
    rs.map((r) => [...r.querySelectorAll("td:nth-child(4) .pill2")].map((x) => (x.textContent ?? "").replace(/\s+/g, " ").trim())),
  );
  const annee = (s: string) => Number(s.slice(-4));
  for (const [i, plages] of camp.entries()) {
    expect(plages.length, `${attendu[i][0]} : campagnes`).toBeGreaterThan(0);
    const couvre = plages.some((p) => {
      const [a, b = a] = p.split(" → ");
      return annee(a) <= annee(campagne) && annee(campagne) <= annee(b);
    });
    expect(couvre, `${attendu[i][0]} : ${plages.join(", ")} couvre ${campagne}`).toBe(true);
    for (const p of plages) expect(p).toMatch(/^\d{4} \/ \d{4}( → \d{4} \/ \d{4})?$/);
  }
  const tot = ligneTotal(t).getByRole("cell");
  await expect(tot.nth(0)).toHaveText(/^\s*Total des champs de la campagne\s*$/);
  await expect(tot.nth(1)).toHaveText(cellule(total));
  // Total = Σ des lignes.
  const somme = attendu.reduce((a, c) => a + Math.round(Number(c[2].replace(",", ".")) * 100), 0);
  expect(somme).toBe(Math.round(Number(total.replace(",", ".")) * 100));
}

test.describe("Admin — Champs", () => {
  test("2024 / 2025 : 15 champs, 63,98 ha ; suppression bloquée « Utilisé dans l’assolement »", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto(URL_2425);
    await verifierChamps(page, CHAMPS_2425, "63,98", "2024 / 2025");
    await ecrituresInactives(page, ["+ Nouveau champ"]);
    const menu = await ouvrirMenu(page, "Actions pour le champ Combe Martin");
    const items = menu.getByRole("menuitem");
    await expect(items.nth(0)).toHaveText(/^\s*Modifier\s*$/);
    await expect(items.nth(1)).toHaveText(/^\s*Supprimer\s*Utilisé dans l[’']assolement\s*$/);
    for (const i of await items.all()) await expect(i).toHaveAttribute("aria-disabled", "true");
    await cliquerAilleurs(page);
    await expect(page.getByRole("menu")).toHaveCount(0);
    // Un seul menu à la fois.
    await page.getByRole("button", { name: "Actions pour le champ Perrode", exact: true }).click();
    await expect(page.getByRole("menu")).toHaveCount(1);
    await expect(page.getByRole("menu").getByRole("menuitem").nth(1)).toHaveText(/Utilisé dans l[’']assolement/);
    await cliquerAilleurs(page);
    await pasDePlantage(page, erreurs);
  });

  test("2025 / 2026 : 17 champs, 75,33 ha ; champ sans parcelle gardé", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto(URL_2526);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2025 \/ 2026/);
    await verifierChamps(page, CHAMPS_2526, "75,33", "2025 / 2026");
    await pasDePlantage(page, erreurs);
  });
});

// ---------- Assolement ----------

async function verifierAssolement(page: Page, attendu: LigneAssol[], total: string, titre: RegExp) {
  await ouvrir(page, "Assolement");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(titre);
  const t = tabAssol(page);
  await expect(t.getByRole("columnheader")).toHaveText([/^\s*Champ\s*$/, /^\s*Culture\s*$/, /^\s*Surface \(ha\)\s*$/, /^\s*Retirer\s*$/]);
  await expect(sansTotal(t)).toHaveCount(attendu.length);
  const lues = (await Promise.all([colonne(t, 1), colonne(t, 2), colonne(t, 3)])) as string[][];
  expect(lues[0].map((c, i) => [c, lues[1][i].replace(/’/g, "'"), lues[2][i]])).toEqual(attendu);
  const tot = ligneTotal(t).getByRole("cell");
  await expect(tot.nth(0)).toHaveText(/^\s*Total de l['’]assolement\s*$/);
  await expect(tot.nth(1)).toHaveText(cellule(total));
  // Pastille de couleur de chaque ligne = couleur de sa culture.
  const couleurs = await sansTotal(t).evaluateAll((rs) =>
    rs.map((r) => getComputedStyle(r.querySelector("td:nth-child(2) .pastille")!).backgroundColor),
  );
  const rgb = (h: string) => `rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(", ")})`;
  expect(couleurs).toEqual(attendu.map((l) => rgb(CULTURES.find((c) => c[0] === l[1])![1])));
  // Lecture seule : pas de liste ni de case modifiable, « Retirer » inactif partout.
  await expect(t.locator("select, input:not([readonly])")).toHaveCount(0);
  await ecrituresInactives(page, ["Retirer", "+ Ajouter une ligne"]);
}

async function verifierControle(page: Page, total: string) {
  const b = boutonControle(page);
  await expect(b).toHaveText(/^\s*✓ Contrôle des surfaces OK\s*$/);
  await expect(b).toHaveAttribute("aria-expanded", "false");
  await expect(b).toHaveCSS("background-color", "rgb(21, 128, 61)");
  await b.click();
  await expect(b).toHaveAttribute("aria-expanded", "true");
  const detail = page.locator(".detail-controle");
  await expect(detail).toContainText(new RegExp(`Total de l['’]assolement :\\s*${total} ha`));
  await expect(detail).toContainText(new RegExp(`Total des champs déclarés :\\s*${total} ha`));
  await expect(detail).toContainText("Écart : 0,00 ha");
  await expect(detail.getByText("Champs à vérifier")).toHaveCount(0);
  await page.getByRole("button", { name: "Fermer le détail du contrôle" }).click();
  await expect(detail).toHaveCount(0);
  await expect(b).toHaveAttribute("aria-expanded", "false");
  // Clic ailleurs : ferme aussi.
  await b.click();
  await expect(detail).toBeVisible();
  await cliquerAilleurs(page);
  await expect(detail).toHaveCount(0);
}

test.describe("Admin — Assolement", () => {
  test("2024 / 2025 : 15 lignes dans l'ordre, Σ = 63,98 ha = champs, contrôle OK", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto(URL_2425);
    await verifierAssolement(page, ASSOL_2425, "63,98", /^\s*Assolement — campagne 2024 \/ 2025 \(récolte 2025\)\s*$/);
    await verifierControle(page, "63,98");
    // Raison du retrait impossible : Combe Martin a 7 livraisons.
    const cm = sansTotal(tabAssol(page)).nth(0);
    await expect(cm.getByText("Retirer", { exact: true })).toHaveAttribute("title", "7 livraisons y sont rattachées");
    // Aucune ligne en erreur.
    await expect(tabAssol(page).locator("tr.erreur, .message-ligne")).toHaveCount(0);
    await expect(page.getByText("à vérifier")).toHaveCount(0);
    await pasDePlantage(page, erreurs);
  });

  test("2025 / 2026 : 17 lignes avec Soja, Σ = 75,33 ha, contrôle OK", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto(URL_2526);
    await verifierAssolement(page, ASSOL_2526, "75,33", /^\s*Assolement — campagne 2025 \/ 2026 \(récolte 2026\)\s*$/);
    await verifierControle(page, "75,33");
    await pasDePlantage(page, erreurs);
  });
});

// ---------- Cultures ----------

test.describe("Admin — Cultures", () => {
  test("ordre, couleurs, Affichée, champs de la livraison ; pas de « Modifier » pour la Jachère", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto(URL_2425);
    await ouvrir(page, "Cultures");
    await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(/^\s*Cultures\s*9 \/ 9 affichées dans l['’]assolement\s*$/);
    const t = tabCultures(page);
    await expect(t.getByRole("columnheader")).toHaveText([/^\s*Culture\s*$/, /^\s*Dans l['’]assolement\s*$/, /^\s*Champs de la livraison\s*$/, /^\s*Modifier\s*$/]);
    await expect(lignes(t)).toHaveCount(CULTURES.length);
    expect((await colonne(t, 1)).map((s) => s.replace(/’/g, "'"))).toEqual(CULTURES.map((c) => c[0]));
    expect(await colonne(t, 3)).toEqual(CULTURES.map((c) => texteLivraison(c[2])));
    const rgb = (h: string) => `rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(", ")})`;
    const couleurs = await lignes(t).evaluateAll((rs) => rs.map((r) => getComputedStyle(r.querySelector("td:first-child .pastille")!).backgroundColor));
    expect(couleurs).toEqual(CULTURES.map((c) => rgb(c[1])));

    for (const [nom, , mesures] of CULTURES) {
      const r = lignes(t).filter({ has: page.getByRole("cell", { name: new RegExp(`^\\s*${nomRegex(nom)}\\s*$`) }) });
      await expect(r, nom).toHaveCount(1);
      const choix = r.getByRole("group");
      await expect(choix.getByRole("button", { name: "Affichée" })).toHaveAttribute("aria-pressed", "true");
      await expect(choix.getByRole("button", { name: "Masquée" })).toHaveAttribute("aria-pressed", "false");
      for (const b of await choix.getByRole("button").all()) await expect(b).toHaveAttribute("aria-disabled", "true");
      const modifier = r.getByRole("button", { name: /Modifier/ });
      if (mesures === null) await expect(modifier, `${nom} : pas de Modifier`).toHaveCount(0);
      else {
        await expect(modifier, `${nom} : Modifier`).toHaveCount(1);
        await expect(modifier).toHaveAttribute("aria-disabled", "true");
      }
    }
    await pasDePlantage(page, erreurs);
  });

  test("Nouvelle culture : 9 mesures, couleur proposée, tout inactif", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto(URL_2425);
    await ouvrir(page, "Cultures");
    await expect(page.getByRole("heading", { name: "Nouvelle culture" })).toBeVisible();
    await expect(page.getByLabel("Nom")).toHaveAttribute("aria-disabled", "true");
    const mesures = page.getByRole("group", { name: "Champs de la livraison" }).getByRole("button");
    await expect(mesures).toHaveCount(9);
    for (const m of await mesures.all()) await expect(m).toHaveAttribute("aria-disabled", "true");
    const couleurs = page.getByRole("group", { name: "Couleur" }).getByRole("button");
    await expect(couleurs.first()).toBeVisible();
    await expect(page.getByRole("group", { name: "Couleur" }).locator('[aria-pressed="true"]')).toHaveCount(1);
    await ecrituresInactives(page, ["Ajouter la culture"]);
    await pasDePlantage(page, erreurs);
  });
});

// ---------- URL, campagnes, robustesse ----------

test.describe("Admin — navigation", () => {
  test("onglet gardé dans l'URL et au rechargement, avec la campagne", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto(URL_2526);
    for (const nom of ["Champs", "Assolement", "Cultures"]) {
      await ouvrir(page, nom);
      await expect(page).toHaveURL(/[?&]campagne=2025-2026(&|$)/);
      await expect(page).toHaveURL(/[?&]onglet=/);
      await page.reload();
      await expect(onglet(page, nom)).toHaveAttribute("aria-selected", "true");
      await expect(page.locator('[role="tab"][aria-selected="true"]')).toHaveCount(1);
      await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2025 \/ 2026/);
    }
    // Retour à Parcellaire : plus de paramètre onglet.
    await ouvrir(page, "Parcellaire");
    await expect(page).not.toHaveURL(/onglet=/);
    // Onglet inconnu : Parcellaire.
    await page.goto(URL_2526 + "&onglet=nimporte");
    await expect(onglet(page, "Parcellaire")).toHaveAttribute("aria-selected", "true");
    await pasDePlantage(page, erreurs);
  });

  test("changer de campagne : reste sur Admin, chiffres de la nouvelle campagne", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto(URL_2425);
    await ouvrir(page, "Champs");
    await expect(ligneTotal(tabChamps(page)).getByRole("cell").nth(1)).toHaveText(cellule("63,98"));
    await page.getByRole("button", { name: "Campagne" }).click();
    await page.getByRole("listbox", { name: "Campagnes" }).getByRole("option", { name: "2025 / 2026" }).click();
    await expect(page).toHaveURL(/\/admin\?campagne=2025-2026/);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2025 \/ 2026/);
    // (Le choix de campagne ne garde pas l'onglet : retour au Parcellaire, comme les autres écrans.)
    await ouvrir(page, "Champs");
    await expect(ligneTotal(tabChamps(page)).getByRole("cell").nth(1)).toHaveText(cellule("75,33"));
    await expect(sansTotal(tabChamps(page))).toHaveCount(17);
    await pasDePlantage(page, erreurs);
  });

  test("le menu du haut garde la campagne", async ({ page }) => {
    await page.goto("/usages?campagne=2025-2026");
    await menuPrincipal(page).getByRole("link", { name: "Admin" }).click();
    await expect(page).toHaveURL(/\/admin\?campagne=2025-2026$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^\s*Admin\s*$/);
  });

  test("2026 / 2027 (campagne sans champ) : aucun plantage dans les 4 onglets", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    const r = await page.goto("/admin?campagne=2026-2027");
    expect(r?.status()).toBeLessThan(400);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2026 \/ 2027/);
    // Parcellaire : indépendant de la campagne.
    await expect(page.getByText(/^\s*39 parcelles · 88,66 ha\s*$/)).toBeVisible();
    for (const nom of ["Champs", "Assolement", "Cultures"]) {
      await ouvrir(page, nom);
      await expect(page.getByRole("tabpanel")).toBeVisible();
    }
    await ouvrir(page, "Assolement");
    await expect(page.getByRole("heading", { level: 2 })).toHaveText(/2026 \/ 2027/);
    await expect(boutonControle(page)).toBeVisible();
    await ouvrir(page, "Cultures");
    await expect(lignes(tabCultures(page))).toHaveCount(CULTURES.length);
    await pasDePlantage(page, erreurs);
  });

  test("tous les éléments marqués comme commandes d'écriture sont inactifs dans chaque onglet", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto(URL_2425);
    for (const nom of ONGLETS) {
      await ouvrir(page, nom);
      // Aucun bouton ni lien d'écriture actif dans le panneau (seuls les onglets, lieux-dits, ⋯ et le contrôle sont actifs).
      const actifs = await page.getByRole("tabpanel").locator("button:not([aria-disabled='true']), a[href]").evaluateAll((bs) =>
        bs.map((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").replace(/\s+/g, " ").trim()),
      );
      const autorises = (s: string) =>
        /^Actions pour (la parcelle|le champ) /.test(s) || LIEUX_DITS.includes(s) || /Contrôle des surfaces/.test(s) || s === "Fermer le menu";
      expect(actifs.filter((s) => !autorises(s)), `${nom} : boutons actifs inattendus`).toEqual([]);
    }
    await expect(page.locator("form")).toHaveCount(0);
    await pasDePlantage(page, erreurs);
  });
});
