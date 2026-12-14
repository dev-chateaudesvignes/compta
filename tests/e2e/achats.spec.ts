import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  cellule,
  cliquerAilleurs,
  echapper,
  ESP,
  ligneDe,
  lignes,
  menuPrincipal,
  nombreFr,
  nomRegex,
  pasDePlantage,
  surveillerErreurs,
  tableauAvec,
  textes,
} from "./outils";

// Écran Achats (docs/maquettes/Achats.dc.html + src/lib/calculs/achats.ts, stock.ts).
// Chiffres réels de la base de travail (lus le 10/12/2026, mêmes que achats.test.ts / stock.test.ts) ; montants à
// 2 décimales sans « € » comme la maquette. Le filtre, la recherche et le tri passent par l'interface (clics, saisie,
// liste), pas par des paramètres d'URL supposés ; l'URL n'est vérifiée qu'après coup (?campagne= gardée, rechargement).
// LECTURE SEULE : aucun test ne clique sur « Nouvel achat », « Modifier » ni « Supprimer ».

const URL_2425 = "/achats?campagne=2024-2025";

/** Familles d'intrants dans l'ordre de l'app (decisions.md « Intrants — familles »). */
const FAMILLES = [
  "Engrais", "Composts / fientes", "Semences", "Désherbants", "Fongicides", "Insecticides", "Antilimaces",
  "Autres phytos", "Adjuvants", "Régulateurs", "Glyphosate", "Oligos", "CaO-MgO / analyse terre",
  "Divers à répartir", "Divers", "Assurance grêle",
] as const;

/** Montant acheté par groupe (lignes « Report stock » exclues), « Tous les achats » en tête. */
type Groupes = { tous: string; intrants: [string, string][]; autres: [string, string][] };

const GROUPES_2425: Groupes = {
  tous: "96 443,05",
  intrants: [
    ["Engrais", "16 395,81"], ["Composts / fientes", "8 355,75"], ["Semences", "5 681,37"],
    // Désherbants : 5 595,47 achetés ; les 2 495,84 € de report ne sont pas comptés.
    ["Désherbants", "5 595,47"], ["Fongicides", "2 973,85"], ["Insecticides", "787,42"], ["Antilimaces", "2 840,40"],
    ["Autres phytos", "868,23"], ["Adjuvants", "174,60"], ["Régulateurs", "362,45"], ["Glyphosate", "412,20"],
    ["Oligos", "458,00"], ["CaO-MgO / analyse terre", "3 350,25"], ["Divers à répartir", "278,10"], ["Divers", "855,49"],
    ["Assurance grêle", "1 852,92"],
  ],
  // Travaux : Synthèse 24 120,90 + Bonus TSA 1 518,45 (centimes répartis depuis le 10/12). Frais généraux = Synthèse.
  autres: [["Travaux", "25 639,35"], ["Frais généraux", "19 561,39"]],
};

/** Ligne du tableau des factures : date, facture (libellé), pastilles du contenu, total (= « Dont » pour 1 ligne). */
type Facture = [date: string, libelle: string, pastille: string, total: string];
const I = "Intrants", R = "Report stock", T = "Travaux";

// Engrais 24/25, tri par défaut (date récente d'abord ; même date : ordre des clés facture 048, 049, 050).
const ENGRAIS_2425: Facture[] = [
  ["31/12/2025", "NP 14.36.0 + 5 MGO 1.200 kgs", I, "769,32"],
  ["31/05/2025", "Avoir Qualité Ammonitrate 0,330", I, "-129,20"],
  ["28/02/2025", "KCL 1T160", I, "501,98"],
  ["31/10/2024", "Sulfonitrate 26/37 8500-570 kgs", I, "3 316,73"],
  ["31/10/2024", "Ammonitrate 33,5 2625+875 kgs", I, "1 370,26"],
  ["31/10/2024", "Urée 46 12750+4250-3320+3000=16680 kgs", I, "7 572,72"],
  ["31/07/2024", "TSP Big Bag 6 T", I, "2 994,00"],
];
const URÉE = ENGRAIS_2425[5][1];
const lib = (i: number) => ENGRAIS_2425[i][1];

// ---------- Sélecteurs ----------

const panneauFiltres = (page: Page) => page.getByRole("region", { name: "Filtrer par famille" });
/** Bouton de filtre dont le libellé (1er enfant) est exactement `nom`. */
const filtre = (page: Page, nom: string) =>
  panneauFiltres(page).getByRole("button").filter({ has: page.getByText(nom, { exact: true }) });

async function choisirFiltre(page: Page, nom: string) {
  await filtre(page, nom).click();
  await expect(filtre(page, nom)).toHaveAttribute("aria-pressed", "true");
}

const tableauFactures = (page: Page) => tableauAvec(page, "Total facture (€)");
const tableauStock = (page: Page) => tableauAvec(page, "Date achat");
/** Compteur « N factures » du titre de la liste (l'onglet Factures le répète). */
const compteurFactures = (page: Page) => page.locator(".liste-achats .titre-liste > span");
/** Onglets Factures / Stock (familles d'intrants seulement). */
const onglet = (page: Page, nom: "Factures" | "Stock") =>
  page.getByRole("group", { name: "Choisir l'affichage" }).getByRole("button").filter({ has: page.getByText(nom, { exact: true }) });
async function voirStock(page: Page) {
  await onglet(page, "Stock").click();
  await expect(onglet(page, "Stock")).toHaveAttribute("aria-pressed", "true");
  await expect(tableauFactures(page)).toHaveCount(0);
}
const recherche = (page: Page) => page.getByLabel("Rechercher");
/** Tape le texte puis Entrée : la liste n'est filtrée qu'à la validation (menu déroulant de propositions). */
async function chercher(page: Page, texte: string) {
  await recherche(page).fill(texte);
  await recherche(page).press("Enter");
}
const tri = (page: Page) => page.getByLabel("Trier par");

/** [libellé, montant] de chaque bouton de filtre, dans l'ordre de l'écran. */
async function lireGroupes(page: Page): Promise<[string, string][]> {
  const boutons = await panneauFiltres(page).getByRole("button").all();
  return Promise.all(boutons.map(async (b) => (await textes(b.locator(":scope > *"))) as [string, string]));
}

/** Libellés (colonne Facture) des lignes du tableau, dans l'ordre. */
const libelles = (page: Page) => textes(lignes(tableauFactures(page)).locator("td:nth-child(2)"));

/** Compare les lignes du tableau des factures à l'attendu (avec colonne « Dont » si un groupe est filtré). */
async function verifierFactures(table: Locator, attendu: Facture[], avecDont = true) {
  const rangees = lignes(table);
  await expect(rangees).toHaveCount(attendu.length);
  for (const [i, [date, libelle, pastille, total]] of attendu.entries()) {
    const c = rangees.nth(i).getByRole("cell");
    const ou = `ligne ${i + 1} (${libelle})`;
    await expect(c.nth(0), `${ou}, Date`).toHaveText(cellule(date));
    await expect(c.nth(1), `${ou}, Facture`).toHaveText(cellule(libelle));
    // Facture d'une ligne (historique) : la pastille seule, pas de « N lignes : … ».
    await expect(c.nth(2), `${ou}, Contenu`).toHaveText(cellule(pastille));
    if (avecDont) await expect(c.nth(3), `${ou}, Dont`).toHaveText(cellule(total));
    await expect(c.nth(avecDont ? 4 : 3), `${ou}, Total facture`).toHaveText(cellule(total));
  }
}

const nombreFactures = (n: number) =>
  new RegExp(n === 0 ? "aucune facture" : `(^|\\D)${n}\\s*(lignes? de )?factures?`);

/** Bouton ⋯ d'une ligne du tableau des factures. */
const boutonActions = (ligne: Locator) => ligne.getByRole("button", { name: /^Actions pour/ });

/** Vérifie une ligne du tableau de stock : produit, date achat, acheté (€), en stock (quantité et unité). */
async function verifierStock(page: Page, [produit, date, achete, enStock]: [string, string, string, string]) {
  const l = ligneDe(tableauStock(page), produit);
  await expect(l, `produit ${produit} dans le stock`).toHaveCount(1);
  const c = l.getByRole("cell");
  await expect(c.nth(1)).toHaveText(cellule(date));
  await expect(c.nth(2)).toHaveText(cellule(achete));
  const [, n, unite] = enStock.match(/^([-\d\s,]+?)\s+(\S+)$/)!;
  await expect(c.nth(3)).toHaveText(new RegExp(`^\\s*${nombreFr(n).source}${ESP}${echapper(unite)}\\s*$`));
}

// ---------- 2024 / 2025 ----------

test.describe("Achats 2024 / 2025", () => {
  let erreurs: string[];

  test.beforeEach(async ({ page }) => {
    erreurs = surveillerErreurs(page);
    const reponse = await page.goto(URL_2425);
    expect(reponse?.status(), "statut HTTP de /achats").toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Achats\s*—\s*campagne 2024 \/ 2025/);
  });

  test.afterEach(async ({ page }) => {
    await pasDePlantage(page, erreurs);
  });

  test("titre, campagne, onglet actif du menu, bouton Nouvel achat", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2024 \/ 2025/);
    await expect(menuPrincipal(page).getByRole("link", { name: "Achats" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: /Nouvel achat/ })).toHaveAttribute("href", "/achats/nouvel?campagne=2024-2025");
  });

  test("filtres de gauche : Tous, 16 familles d'intrants, Travaux, Frais généraux, avec leur montant ; pas de Hors culture", async ({ page }) => {
    await expect(panneauFiltres(page).getByRole("heading", { level: 2 })).toHaveText(["Achats d'intrants", "Autres achats"].map((t) => new RegExp(`^\\s*${nomRegex(t)}\\s*$`)));
    const g = await lireGroupes(page);
    const attendu = [["Tous les achats", GROUPES_2425.tous], ...GROUPES_2425.intrants, ...GROUPES_2425.autres];
    expect(g.map(([n]) => n)).toEqual(attendu.map(([n]) => n));
    attendu.forEach(([n, m], i) => expect(g[i][1], `montant de ${n}`).toMatch(cellule(m)));
    expect(GROUPES_2425.intrants.map(([n]) => n)).toEqual([...FAMILLES]);
    await expect(filtre(page, "Hors culture")).toHaveCount(0);
  });

  test("filtre par défaut Engrais : titre, nombre, colonnes, 7 factures dans l'ordre, Σ Dont = 16 395,81", async ({ page }) => {
    await expect(filtre(page, "Engrais")).toHaveAttribute("aria-pressed", "true");
    await expect(panneauFiltres(page).locator('button[aria-pressed="true"]')).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 2, name: "Factures : Engrais" })).toBeVisible();
    await expect(compteurFactures(page)).toHaveText(nombreFactures(7));
    const entetes = await textes(tableauFactures(page).getByRole("columnheader"));
    expect(entetes).toEqual(["Date", "Facture", "Contenu", "Dont engrais (€)", "Total facture (€)", "Actions"]);
    await verifierFactures(tableauFactures(page), ENGRAIS_2425);
    const somme = ENGRAIS_2425.reduce((a, f) => a + Math.round(Number(f[3].replace(/\s/g, "").replace(",", ".")) * 100), 0);
    expect(somme / 100).toBe(16395.81);
  });

  test("Tous les achats : 168 factures, pas de colonne Dont ni de stock ; sans date à la fin", async ({ page }) => {
    await choisirFiltre(page, "Tous les achats");
    await expect(page.getByRole("heading", { level: 2, name: "Toutes les factures" })).toBeVisible();
    await expect(compteurFactures(page)).toHaveText(nombreFactures(168));
    await expect(lignes(tableauFactures(page))).toHaveCount(168);
    expect(await textes(tableauFactures(page).getByRole("columnheader"))).toEqual(["Date", "Facture", "Contenu", "Total facture (€)", "Actions"]);
    await expect(tableauStock(page)).toHaveCount(0);
    // Date récente d'abord (« Broyage de Cailloux » daté du 12/12/2026 dans la base) ; achats sans date en dernier.
    await expect(lignes(tableauFactures(page)).first().getByRole("cell").nth(1)).toHaveText(cellule("Broyage de Cailloux"));
    await expect(lignes(tableauFactures(page)).last().getByRole("cell").first()).toHaveText(cellule("sans date"));
  });

  test("Travaux (17) et Frais généraux (58) : sans tableau de stock, pastilles du type", async ({ page }) => {
    await choisirFiltre(page, "Travaux");
    await expect(page.getByRole("heading", { level: 2, name: "Factures : Travaux" })).toBeVisible();
    await expect(lignes(tableauFactures(page))).toHaveCount(17);
    await expect(compteurFactures(page)).toHaveText(nombreFactures(17));
    await expect(tableauStock(page)).toHaveCount(0);
    await expect(lignes(tableauFactures(page)).locator("td:nth-child(3) .pill2", { hasText: T })).toHaveCount(17);

    await choisirFiltre(page, "Frais généraux");
    await expect(lignes(tableauFactures(page))).toHaveCount(58);
    await expect(lignes(tableauFactures(page)).locator("td:nth-child(3)").filter({ hasText: "Frais généraux" })).toHaveCount(58);
    await expect(tableauStock(page)).toHaveCount(0);
  });

  test("lignes Report stock : pastille, sans menu ⋯, non comptées dans le montant acheté (Insecticides 787,42)", async ({ page }) => {
    await choisirFiltre(page, "Insecticides");
    await verifierFactures(tableauFactures(page), [
      ["28/02/2025", "Ercole 50 + 50 kgs", I, "388,00"],
      ["28/02/2025", "VOLIAM 1 l", I, "279,60"],
      ["30/09/2024", "Lambdastar 2 + 2 = 4 l", I, "119,82"],
      // Reports au 01/07/2024 (748,32 € en tout) : affichés, hors « acheté ».
      ["01/07/2024", "Boravi WG 24,6 kgs", R, "543,66"],
      ["01/07/2024", "Mavrick Smart 1,6 l", R, "77,15"],
      ["01/07/2024", "Lambdastar 2 l (report 23/24)", R, "127,51"],
    ]);
    const rangees = lignes(tableauFactures(page));
    for (let i = 0; i < 6; i++) await expect(boutonActions(rangees.nth(i))).toHaveCount(i < 3 ? 1 : 0);
    // 388 + 279,60 + 119,82 = 787,42 (et non 1 535,74 avec les reports).
    await expect(filtre(page, "Insecticides").locator(":scope > *").nth(1)).toHaveText(cellule("787,42"));
  });

  test("recherche sans accents ni majuscules ; aucun résultat : message, pas de tableau", async ({ page }) => {
    await choisirFiltre(page, "Tous les achats");
    await chercher(page, "UREE");
    expect(await libelles(page)).toEqual([URÉE]);
    await expect(compteurFactures(page)).toHaveText(nombreFactures(1));

    // Recherche sur toute la campagne filtrée : achat et report du même produit.
    await chercher(page, "  lambdastar ");
    expect(await libelles(page)).toEqual(["Lambdastar 2 + 2 = 4 l", "Lambdastar 2 l (report 23/24)"]);

    await chercher(page, "wanaka");
    await expect(lignes(tableauFactures(page))).toHaveCount(4);

    await chercher(page, "zzz");
    await expect(tableauFactures(page)).toHaveCount(0);
    await expect(page.getByText("Aucun achat ne correspond à la recherche.")).toBeVisible();
    await expect(compteurFactures(page)).toHaveText(nombreFactures(0));

    await chercher(page, "");
    await expect(lignes(tableauFactures(page))).toHaveCount(168);
  });

  test("menu déroulant : la frappe ne filtre pas, une proposition choisie filtre ; Échap ferme", async ({ page }) => {
    await choisirFiltre(page, "Engrais");
    await recherche(page).fill("ur");
    const menu = page.getByRole("listbox", { name: "Propositions" });
    await expect(menu.getByRole("option")).toHaveText([URÉE]);
    await expect(lignes(tableauFactures(page)), "pas de filtrage pendant la frappe").toHaveCount(7);
    await recherche(page).press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(recherche(page), "Échap ne vide pas le champ").toHaveValue("ur");
    // Flèche bas : rouvre le menu, puis choisit la proposition.
    await recherche(page).press("ArrowDown");
    await expect(menu).toBeVisible();
    await recherche(page).press("ArrowDown");
    await recherche(page).press("Enter");
    await expect(recherche(page)).toHaveValue(URÉE);
    expect(await libelles(page)).toEqual([URÉE]);
    await expect(menu).toHaveCount(0);
    // Champ vidé : toute la liste revient sans valider.
    await recherche(page).fill("");
    await expect(lignes(tableauFactures(page))).toHaveCount(7);
    // Clic sur une proposition.
    await recherche(page).fill("tsp");
    await menu.getByRole("option", { name: "TSP Big Bag 6 T" }).click();
    expect(await libelles(page)).toEqual(["TSP Big Bag 6 T"]);
  });

  test("la recherche s'applique dans la famille choisie et reste quand on change de famille", async ({ page }) => {
    await chercher(page, "urée");
    expect(await libelles(page)).toEqual([URÉE]);
    await choisirFiltre(page, "Désherbants");
    await expect(recherche(page)).toHaveValue("urée");
    await expect(page.getByText("Aucun achat ne correspond à la recherche.")).toBeVisible();
  });

  test("tris de la maquette (Engrais)", async ({ page }) => {
    const options = await textes(tri(page).locator("option"));
    expect(options).toEqual([
      "Date (récent d’abord)", "Date (ancien d’abord)", "Montant (plus grand d’abord)", "Montant (plus petit d’abord)",
      "Libellé (A → Z)", "Famille",
    ]);
    await expect(tri(page).locator("option:checked")).toHaveText("Date (récent d’abord)");

    const parLibelle = [lib(4), lib(1), lib(2), lib(0), lib(3), lib(6), lib(5)];
    const attendus: [string, string[]][] = [
      ["Date (ancien d’abord)", [lib(6), lib(3), lib(4), lib(5), lib(2), lib(1), lib(0)]],
      ["Montant (plus grand d’abord)", [lib(5), lib(3), lib(6), lib(4), lib(0), lib(2), lib(1)]],
      ["Montant (plus petit d’abord)", [lib(1), lib(2), lib(0), lib(4), lib(6), lib(3), lib(5)]],
      ["Libellé (A → Z)", parLibelle],
      // Une seule famille : même ordre que par libellé.
      ["Famille", parLibelle],
      ["Date (récent d’abord)", ENGRAIS_2425.map((f) => f[1])],
    ];
    for (const [option, ordre] of attendus) {
      await tri(page).selectOption({ label: option });
      await expect.poll(() => libelles(page), { message: `tri « ${option} »` }).toEqual(ordre);
    }
  });

  test("tri par famille sur Tous les achats : familles par ordre alphabétique, puis libellé", async ({ page }) => {
    await choisirFiltre(page, "Tous les achats");
    await tri(page).selectOption({ label: "Famille" });
    await expect.poll(async () => (await libelles(page)).slice(0, 4))
      .toEqual(["Gondor 1 l", "Huile Mix-In 20 l", "Lhuile Mix-in 11,5 l", "Neutral Optima 0,55 litre"]);
  });

  test("tableau « Stock : Engrais » au 30 juin : Urée 46, 3 000 kg", async ({ page }) => {
    await choisirFiltre(page, "Engrais");
    // Onglet Factures par défaut : le stock est derrière l'onglet Stock.
    await expect(onglet(page, "Factures")).toHaveAttribute("aria-pressed", "true");
    await expect(tableauStock(page)).toHaveCount(0);
    await voirStock(page);
    await expect(page).toHaveURL(/[?&]vue=stock/);
    await expect(page.getByRole("heading", { level: 2, name: "Stock : Engrais" })).toBeVisible();
    expect(await textes(tableauStock(page).getByRole("columnheader"))).toEqual(["Produit", "Date achat", "Acheté (€)", "En stock au 30 juin"]);
    await expect(lignes(tableauStock(page))).toHaveCount(1);
    // Stock au 30/06 de la base : 3 000 kg (1 362 € : non affiché, la maquette ne montre que la quantité).
    await verifierStock(page, ["Urée 46", "31/10/2024", "7 572,72", "3 000 kg"]);
  });

  test("stock d'autres familles : produit seulement reporté, report + achat, famille sans stock", async ({ page }) => {
    await choisirFiltre(page, "Désherbants");
    await voirStock(page);
    await expect(page.getByRole("heading", { level: 2, name: "Stock : Désherbants" })).toBeVisible();
    await verifierStock(page, ["Avadex 480", "report 23/24", "1 132,78", "7 l"]);
    const noms = await textes(lignes(tableauStock(page)).locator("td:first-child"));
    expect(noms, "produits triés par nom").toEqual([...noms].sort((a, b) => a.localeCompare(b, "fr")));

    await choisirFiltre(page, "Antilimaces");
    await verifierStock(page, ["Ironmax Pro", "31/10/2024", "1 486,90", "120 kg"]);

    await choisirFiltre(page, "Glyphosate");
    await verifierStock(page, ["Agave", "31/03/2025", "851,00", "37 l"]);

    await choisirFiltre(page, "Assurance grêle");
    // L'onglet Stock reste choisi d'une famille d'intrants à l'autre.
    await expect(onglet(page, "Stock")).toHaveAttribute("aria-pressed", "true");
    await expect(lignes(tableauStock(page))).toHaveCount(1);
    await expect(lignes(tableauStock(page)).getByRole("cell").first()).toHaveText(/Rien en stock au 30 juin/);
  });

  test("aucun reste à répartir « à vérifier » (centimes corrigés le 10/12) ; Bonus TSA normal", async ({ page }) => {
    await choisirFiltre(page, "Travaux");
    await expect(lignes(tableauFactures(page)).filter({ hasText: /à vérifier/ })).toHaveCount(0);
    await expect(ligneDe(tableauFactures(page), "Bonus TSA")).not.toContainText(/à vérifier/);
    await choisirFiltre(page, "Tous les achats");
    await expect(lignes(tableauFactures(page)).filter({ hasText: /à vérifier/ })).toHaveCount(0);
  });

  test("menu ⋯ : Modifier et Supprimer, un seul ouvert, se ferme au clic ailleurs", async ({ page }) => {
    const rangees = lignes(tableauFactures(page));
    const bouton = boutonActions(rangees.nth(0));
    await expect(bouton).toHaveAttribute("aria-label", /NP 14\.36\.0.*31\/12\/2025/);
    await expect(bouton).toHaveAttribute("aria-expanded", "false");
    await bouton.click();
    await expect(bouton).toHaveAttribute("aria-expanded", "true");
    const menu = page.getByRole("menu");
    await expect(menu).toHaveCount(1);
    await expect(menu.getByRole("menuitem")).toHaveText([/^\s*Modifier\s*$/, /^\s*Supprimer\s*$/]);
    // Modifier = lien vers le formulaire ; Supprimer ouvre la confirmation (testée dans achats-ecriture.spec.ts).
    await expect(menu.getByRole("menuitem", { name: "Modifier" })).toHaveAttribute("href", /^\/achats\/2425-\d{3}\/modifier$/);

    await cliquerAilleurs(page);
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(bouton).toHaveAttribute("aria-expanded", "false");

    // Un seul menu à la fois ; changer de famille ferme le menu.
    await boutonActions(rangees.nth(1)).click();
    await expect(page.getByRole("menu")).toHaveCount(1);
    await cliquerAilleurs(page);
    await boutonActions(rangees.nth(2)).click();
    await expect(page.getByRole("menu")).toHaveCount(1);
    await expect(boutonActions(rangees.nth(1))).toHaveAttribute("aria-expanded", "false");
    await cliquerAilleurs(page);
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/achats\?campagne=2024-2025$/);
  });

  test("filtre, recherche et tri gardés dans l'URL avec la campagne ; rechargement", async ({ page }) => {
    await choisirFiltre(page, "Fongicides");
    await chercher(page, "pack");
    await tri(page).selectOption({ label: "Montant (plus grand d’abord)" });
    await expect(page).toHaveURL(/[?&]campagne=2024-2025(&|$)/);
    const avant = await libelles(page);
    expect(avant.length).toBeGreaterThan(0);
    expect(avant.every((l) => /pack/i.test(l))).toBe(true);

    await page.reload();
    await expect(filtre(page, "Fongicides")).toHaveAttribute("aria-pressed", "true");
    await expect(recherche(page)).toHaveValue("pack");
    await expect(tri(page).locator("option:checked")).toHaveText("Montant (plus grand d’abord)");
    expect(await libelles(page)).toEqual(avant);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2024 \/ 2025/);
  });
});

// ---------- 2025 / 2026 : Hors culture, report d'engrais, achat sans date ----------
// Campagne close (Statut « Terminée » dans Airtable depuis le 30/06/2026) : le stock affiché est celui au 30 juin.

test.describe("Achats 2025 / 2026", () => {
  test("Hors culture après les familles ; Engrais : report Urée 46 non compté, achat sans date à la fin ; stock", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto("/achats?campagne=2025-2026");
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2025 \/ 2026/);

    const g = await lireGroupes(page);
    expect(g.map(([n]) => n)).toEqual(["Tous les achats", ...FAMILLES, "Hors culture", "Travaux", "Frais généraux"]);
    const montants = Object.fromEntries(g);
    expect(montants["Tous les achats"]).toMatch(cellule("101 005,88"));
    expect(montants["Engrais"]).toMatch(cellule("15 751,74"));
    expect(montants["Hors culture"]).toMatch(cellule("327,20"));
    // Famille sans achat (seulement du report, ou rien) : 0,00.
    expect(montants["CaO-MgO / analyse terre"]).toMatch(cellule("0,00"));
    expect(montants["Autres phytos"]).toMatch(cellule("0,00"));
    expect(montants["Travaux"]).toMatch(cellule("22 373,35"));
    expect(montants["Frais généraux"]).toMatch(cellule("19 721,52"));

    await expect(filtre(page, "Engrais")).toHaveAttribute("aria-pressed", "true");
    await verifierFactures(tableauFactures(page), [
      ["31/01/2026", "NP 14.36.0 600 kgs", I, "470,88"],
      ["30/11/2025", "Urée 46 10.500+3500=14.000 kg", I, "7 021,00"],
      ["30/11/2025", "Ammo 33,5 1.800+700=2500 kgs", I, "1 103,30"],
      ["30/11/2025", "Sulfonitrate 7500+2500=10000 kgs", I, "4 410,00"],
      ["31/07/2025", "TSP 45 4 T 800", I, "2 884,56"],
      ["01/07/2025", "Urée 46 3000 kgs", R, "1 362,00"],
      ["sans date", "TSP à Benoit 235 kgs", I, "-138,00"],
    ]);
    await expect(boutonActions(ligneDe(tableauFactures(page), "Urée 46 3000 kgs"))).toHaveCount(0);

    await voirStock(page);
    await expect(tableauStock(page).getByRole("columnheader").last()).toHaveText("En stock au 30 juin");
    expect(await textes(lignes(tableauStock(page)).locator("td:first-child"))).toEqual(["Ammonitrate 33,5", "Sulfonitrate 26/31", "Urée 46"]);
    await verifierStock(page, ["Urée 46", "30/11/2025", "8 383,00", "1 810 kg"]);
    await verifierStock(page, ["Ammonitrate 33,5", "30/11/2025", "1 103,30", "1 000 kg"]);

    // Aucun reste à répartir anormal en 25/26.
    await choisirFiltre(page, "Tous les achats");
    await expect(lignes(tableauFactures(page))).toHaveCount(177);
    await expect(lignes(tableauFactures(page)).filter({ hasText: /à vérifier/ })).toHaveCount(0);

    // Hors culture : pas de tableau de stock (pas une famille d'intrants du catalogue).
    await choisirFiltre(page, "Hors culture");
    await expect(lignes(tableauFactures(page))).toHaveCount(2);
    await pasDePlantage(page, erreurs);
  });
});

// ---------- 2026 / 2027 : campagne « En cours », vide ----------

test.describe("campagne sans achat (2026 / 2027, « En cours », vide)", () => {
  test("l'écran s'affiche sans planter : aucune facture, stock « Disponible » vide", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    const reponse = await page.goto("/achats?campagne=2026-2027");
    expect(reponse?.status(), "statut HTTP").toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Achats/);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2026 \/ 2027/);
    await expect(filtre(page, "Engrais")).toHaveAttribute("aria-pressed", "true");
    await expect(filtre(page, "Hors culture")).toHaveCount(0);
    await expect(tableauFactures(page)).toHaveCount(0);
    await expect(compteurFactures(page)).toHaveText(nombreFactures(0));
    await expect(page.getByText("Aucun achat pour cette famille sur la campagne.")).toBeVisible();
    // Campagne en cours : la dernière colonne du stock est le disponible, pas le 30 juin.
    await voirStock(page);
    await expect(tableauStock(page).getByRole("columnheader").last()).toHaveText("Disponible");
    await expect(lignes(tableauStock(page)).getByRole("cell").first()).toHaveText(/Rien en stock/);

    await choisirFiltre(page, "Tous les achats");
    await expect(page.getByText("Aucun achat sur la campagne.")).toBeVisible();
    await pasDePlantage(page, erreurs);
  });
});

// ---------- Navigation ----------

test.describe("navigation vers Achats", () => {
  test("depuis Ventes, le menu du haut garde la campagne choisie", async ({ page }) => {
    await page.goto("/ventes?campagne=2025-2026");
    await menuPrincipal(page).getByRole("link", { name: "Achats" }).click();
    await expect(page).toHaveURL(/\/achats\?campagne=2025-2026$/);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2025 \/ 2026/);
    await expect(filtre(page, "Engrais")).toHaveAttribute("aria-pressed", "true");
  });

  test("depuis Achats, Synthèse, Livraisons et Ventes gardent la campagne", async ({ page }) => {
    await page.goto(URL_2425);
    const menu = menuPrincipal(page);
    await expect(menu.getByRole("link", { name: "Synthèse" })).toHaveAttribute("href", /\/\?campagne=2024-2025$/);
    await expect(menu.getByRole("link", { name: "Livraisons" })).toHaveAttribute("href", /\/livraisons\?campagne=2024-2025$/);
    await menu.getByRole("link", { name: "Ventes" }).click();
    await expect(page).toHaveURL(/\/ventes\?campagne=2024-2025$/);
  });

  test("changer de campagne depuis Achats reste sur Achats et revient au filtre Engrais", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto(URL_2425);
    await choisirFiltre(page, "Travaux");
    await page.getByRole("button", { name: "Campagne" }).click();
    await page.getByRole("listbox", { name: "Campagnes" }).getByRole("option", { name: "2023 / 2024" }).click();
    await expect(page).toHaveURL(/\/achats\?campagne=2023-2024$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/2023 \/ 2024/);
    await expect(filtre(page, "Engrais")).toHaveAttribute("aria-pressed", "true");
    await expect(lignes(tableauFactures(page)).first()).toBeVisible();
    await pasDePlantage(page, erreurs);
  });
});
