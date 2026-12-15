import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  cellule,
  cliquerAilleurs,
  ESP,
  espaces,
  lignes,
  nombreFr,
  nomRegex,
  onglet,
  onglets,
  ouvrirOnglet,
  pasDePlantage,
  surveillerErreurs,
  tableauAvec,
} from "./outils";

// Écran Ventes (docs/maquettes/Ventes.dc.html + src/lib/calculs/ventes.ts).
// Chiffres réels de la base de travail (lus le 10/12/2026, mêmes que src/lib/calculs/ventes.test.ts) ; décimales de
// la maquette : sous-titre d'onglet en € arrondi à l'euro, résumé et montants à 2 décimales, quantités et cumul à
// 1 décimale, part de la récolte en % entier. Total net d'un onglet = Synthèse.Total chiffre d'affaires.
// LECTURE SEULE : aucun test ne clique sur « Supprimer », « Modifier », « Nouvelle vente » ni « Aides PAC ».

const URL_2425 = "/ventes?campagne=2024-2025";

const G = "Vente de grain", P = "Paille / foin", A = "Aides PAC", I = "Indemnité grêle";

/** Ligne attendue : date, type, quantité (t), montant brut (€), montant net (€), cumul (t), part de la récolte. */
type Ligne = [date: string, type: string, quantite: string, brut: string, net: string, cumul: string, part: string];

type Culture = {
  nom: string;
  /** Sous-titre de l'onglet (maquette) : « 8 ventes · 29 845 € net ». */
  sousTitre: [nb: number, netArrondi: string];
  /** Résumé à côté du titre : partie grain (quantité, prix moyen) si une quantité est vendue, puis total net. */
  grain?: [quantite: string, prixMoyen: string];
  totalNet: string;
  /** Lignes dans l'ordre du tableau : type (grain, paille, aides PAC, grêle), puis date ; sans date à la fin. */
  lignes: Ligne[];
};

const CULTURES_2425: Culture[] = [
  {
    nom: "Blé",
    sousTitre: [8, "29 845"],
    grain: ["153,3", "160,10"],
    totalNet: "29 845,05",
    lignes: [
      ["10/10/2025", G, "25,0", "4 025,00", "4 025,00", "25,0", "16 %"],
      ["24/10/2025", G, "25,0", "3 925,00", "3 925,00", "50,0", "33 %"],
      ["28/10/2025", G, "25,0", "4 025,00", "4 025,00", "75,0", "49 %"],
      ["04/12/2025", G, "50,0", "8 000,00", "8 000,00", "125,0", "82 %"],
      // 153,331 t vendues / 153,351 t livrées = 99,99 % → « 100 % ».
      ["10/12/2025", G, "28,3", "4 476,30", "4 476,30", "153,3", "100 %"],
      // Ajustement import (encaissé FARM − contrats) : sans date ni quantité, donc ni cumul ni part.
      ["sans date", G, "—", "97,35", "97,35", "—", "—"],
      ["30/06/2025", P, "—", "394,91", "394,91", "—", "—"],
      ["30/06/2025", A, "—", "4 901,49", "4 901,49", "—", "—"],
    ],
  },
  {
    nom: "Orge d'hiver",
    sousTitre: [6, "29 475"],
    grain: ["85,8", "156,28"],
    totalNet: "29 474,71",
    lignes: [
      // Même date : N° croissant (13 avant 14).
      ["31/07/2025", G, "75,5", "12 080,96", "12 080,96", "75,5", "88 %"],
      ["31/07/2025", G, "10,2", "1 486,11", "1 486,11", "85,8", "100 %"],
      ["sans date", G, "—", "-165,51", "-165,51", "—", "—"],
      ["30/06/2025", P, "—", "286,76", "286,76", "—", "—"],
      ["30/06/2025", A, "—", "3 559,14", "3 559,14", "—", "—"],
      ["30/06/2025", I, "—", "12 227,25", "12 227,25", "—", "—"],
    ],
  },
  {
    nom: "Colza",
    sousTitre: [8, "33 861"],
    grain: ["55,9", "482,53"],
    totalNet: "33 860,80",
    lignes: [
      ["13/01/2025", G, "12,5", "6 050,00", "6 050,00", "12,5", "22 %"],
      ["19/02/2025", G, "12,5", "6 250,00", "6 250,00", "25,0", "45 %"],
      ["08/08/2025", G, "12,5", "5 925,00", "5 925,00", "37,5", "67 %"],
      ["31/10/2025", G, "12,5", "6 087,50", "6 087,50", "50,0", "89 %"],
      ["17/11/2025", G, "5,9", "2 873,83", "2 873,83", "55,9", "100 %"],
      ["sans date", G, "—", "-217,97", "-217,97", "—", "—"],
      ["30/06/2025", A, "—", "3 377,44", "3 377,44", "—", "—"],
      ["30/06/2025", I, "—", "3 515,00", "3 515,00", "—", "—"],
    ],
  },
  {
    nom: "Maïs",
    sousTitre: [4, "8 067"],
    grain: ["45,8", "143,12"],
    totalNet: "8 066,80",
    lignes: [
      // Maïs 2025 : livré 45,763 t (bon reconstitué à l'import du 15/12/2026) = vendu.
      ["06/11/2025", G, "25,0", "4 200,00", "4 200,00", "25,0", "55 %"],
      ["24/04/2026", G, "20,8", "3 508,95", "3 508,95", "45,8", "100 %"],
      ["sans date", G, "—", "-1 159,38", "-1 159,38", "—", "—"],
      ["30/06/2025", A, "—", "1 517,23", "1 517,23", "—", "—"],
    ],
  },
  {
    nom: "Jachère",
    sousTitre: [2, "1 340"],
    totalNet: "1 340,34",
    lignes: [
      ["30/06/2025", P, "—", "163,80", "163,80", "—", "—"],
      ["30/06/2025", A, "—", "1 176,54", "1 176,54", "—", "—"],
    ],
  },
];

/** Colonnes de la maquette (la dernière, « Actions », n'a qu'un libellé caché aux yeux). */
const COLONNES = [
  "Date", "Type", "Quantité nette (t)", "Montant brut (€)", "Taxes (€)", "Cotisations (€)", "Montant net (€)",
  "Cumul vente (t)", "Part de la récolte vendue",
];

// ---------- Sélecteurs et textes attendus ----------

const tableauVentes = (page: Page) => tableauAvec(page, "Montant net (€)");

/** « 8 ventes · 29 845 € net » (« 1 vente », « aucune vente »). */
const sousTitreRegex = ([nb, net]: Culture["sousTitre"]) =>
  new RegExp(`${nb}${ESP}ventes?${ESP}·${ESP}${nombreFr(net).source}${ESP}€${ESP}net`);

/** « Grain : 153,3 t vendues · prix moyen 160,10 €/t · Total net : 29 845,05 € » (partie grain facultative). */
function resumeRegex(c: Culture): RegExp {
  const total = `Total net${ESP}:${ESP}${nombreFr(c.totalNet).source}${ESP}€`;
  if (!c.grain) return new RegExp(`^\\s*${total}\\s*$`);
  const [q, prix] = c.grain;
  return new RegExp(
    `Grain${ESP}:${ESP}${nombreFr(q).source}${ESP}t vendues${ESP}·${ESP}prix moyen${ESP}${nombreFr(prix).source}${ESP}€/t${ESP}·${ESP}${total}`,
  );
}

/** Ligne de la maquette → textes attendus des 9 premières cellules (taxes et cotisations vides : « — »). */
const cellulesAttendues = ([date, type, q, brut, net, cumul, part]: Ligne) => [
  cellule(date),
  // Type : libellé d'Airtable (un complément éventuel, ex. « ajustement import », est toléré après).
  new RegExp(`^\\s*${nomRegex(type)}`),
  cellule(q), cellule(brut), cellule("—"), cellule("—"), cellule(net), cellule(cumul), cellule(part),
];

const panneau = (page: Page) => page.getByRole("tabpanel");

async function verifierLignes(table: Locator, attendu: Ligne[]) {
  const rangees = lignes(table);
  await expect(rangees).toHaveCount(attendu.length);
  for (const [i, l] of attendu.entries()) {
    const cellules = rangees.nth(i).getByRole("cell");
    for (const [j, re] of cellulesAttendues(l).entries()) {
      await expect(cellules.nth(j), `ligne ${i + 1} (${l[0]}, ${l[1]}), colonne ${COLONNES[j]}`).toHaveText(re);
    }
  }
}

/** Bouton ⋯ de la n-ième ligne du tableau (« Actions pour la vente du … »). */
const boutonActions = (page: Page, n: number) =>
  lignes(tableauVentes(page)).nth(n).getByRole("button", { name: /^Actions pour/ });

// ---------- 2024 / 2025 ----------

test.describe("Ventes 2024 / 2025", () => {
  let erreurs: string[];

  test.beforeEach(async ({ page }) => {
    erreurs = surveillerErreurs(page);
    const reponse = await page.goto(URL_2425);
    expect(reponse?.status(), "statut HTTP de /ventes").toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Ventes/);
  });

  test.afterEach(async ({ page }) => {
    await pasDePlantage(page, erreurs);
  });

  test("titre, campagne, onglet actif du menu, boutons Nouvelle vente / Aides PAC", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/2025/);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2024 \/ 2025/);
    await expect(page.getByRole("navigation", { name: "Menu principal" }).getByRole("link", { name: "Ventes" }))
      .toHaveAttribute("aria-current", "page");
    // Liens vers les formulaires (campagne et onglet gardés).
    await expect(page.getByRole("link", { name: /Nouvelle vente/ })).toHaveAttribute("href", "/ventes/nouvelle?campagne=2024-2025&culture=ble");
    await expect(page.getByRole("link", { name: /^\W*Aides PAC\s*$/ })).toHaveAttribute("href", "/ventes/aide-pac/nouvelle?campagne=2024-2025");
  });

  test("onglets : cultures dans l'ordre, Jachère comprise, Blé ouvert par défaut", async ({ page }) => {
    const noms = (await onglets(page).allTextContents()).map(espaces);
    expect(noms).toHaveLength(CULTURES_2425.length);
    CULTURES_2425.forEach((c, i) => expect(noms[i]).toMatch(new RegExp(`^${nomRegex(c.nom)}`)));
    await expect(onglet(page, "Blé")).toHaveAttribute("aria-selected", "true");
    for (const c of CULTURES_2425.slice(1)) await expect(onglet(page, c.nom)).toHaveAttribute("aria-selected", "false");
  });

  test("sous-titres des onglets : nombre de ventes et total net (= Synthèse.Total chiffre d'affaires)", async ({ page }) => {
    for (const c of CULTURES_2425) await expect(onglet(page, c.nom)).toHaveText(sousTitreRegex(c.sousTitre));
  });

  test("colonnes du tableau (maquette)", async ({ page }) => {
    const entetes = (await tableauVentes(page).getByRole("columnheader").allTextContents()).map(espaces);
    expect(entetes.slice(0, COLONNES.length)).toEqual(COLONNES);
    // Colonne des actions : libellé « Actions » seulement pour les lecteurs d'écran.
    expect(entetes.slice(COLONNES.length)).toEqual(["Actions"]);
  });

  for (const c of CULTURES_2425) {
    test(`${c.nom} : titre, résumé, ${c.lignes.length} lignes dans l'ordre, cumul et part de la récolte`, async ({ page }) => {
      await ouvrirOnglet(page, c.nom);
      await expect(page).toHaveURL(/[?&]campagne=2024-2025(&|$)/);
      const titre = page.getByRole("heading", { level: 2, name: new RegExp(`Ventes de ${nomRegex(c.nom)}`) });
      await expect(titre).toBeVisible();
      await expect(panneau(page).getByText(resumeRegex(c))).toBeVisible();
      await verifierLignes(tableauVentes(page), c.lignes);
    });
  }

  test("aides PAC (PAC-2025-1) présentes sur chaque culture, Jachère comprise : 14 531,84 € en tout", async ({ page }) => {
    let total = 0;
    for (const c of CULTURES_2425) {
      await ouvrirOnglet(page, c.nom);
      const pac = lignes(tableauVentes(page)).filter({ has: page.getByRole("cell", { name: A, exact: true }) });
      await expect(pac, `aide PAC de ${c.nom}`).toHaveCount(1);
      const attendu = c.lignes.find((l) => l[1] === A)!;
      await expect(pac.getByRole("cell").nth(6)).toHaveText(cellule(attendu[4]));
      total += Number(attendu[4].replace(/\s/g, "").replace(",", "."));
    }
    expect(total).toBeCloseTo(14531.84, 2);
  });

  test("Jachère : pas de vente de grain, pas de partie grain dans le résumé, rien ne plante", async ({ page }) => {
    await ouvrirOnglet(page, "Jachère");
    await expect(page).toHaveURL(/culture=jachere/);
    await expect(panneau(page).getByText(/Grain\s*:/)).toHaveCount(0);
    await expect(lignes(tableauVentes(page)).filter({ hasText: G })).toHaveCount(0);
  });

  test("menu ⋯ d'une vente : Modifier et Supprimer, se ferme au clic ailleurs", async ({ page }) => {
    const bouton = boutonActions(page, 0);
    await expect(bouton).toHaveAttribute("aria-label", /10\/10\/2025/);
    await expect(bouton).toHaveAttribute("aria-expanded", "false");
    await bouton.click();
    await expect(bouton).toHaveAttribute("aria-expanded", "true");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem")).toHaveText([/^\s*Modifier\s*$/, /Supprimer/]);
    // Modifier = lien vers le formulaire ; Supprimer ouvre la confirmation (testée dans ventes-ecriture.spec.ts).
    await expect(menu.getByRole("menuitem", { name: "Modifier" })).toHaveAttribute("href", /^\/ventes\/rec[A-Za-z0-9]{14}\/modifier$/);

    await cliquerAilleurs(page);
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(bouton).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/ventes\?campagne=2024-2025$/);
  });

  test("menu ⋯ d'une aide PAC : « Modifier l'aide PAC » seul, pas de Supprimer", async ({ page }) => {
    // Blé : l'aide PAC est la dernière ligne.
    const bouton = boutonActions(page, CULTURES_2425[0].lignes.length - 1);
    await bouton.click();
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem")).toHaveText([new RegExp(`Modifier ${nomRegex("l'aide PAC")}`)]);
    await expect(menu.getByRole("menuitem", { name: /Supprimer/ })).toHaveCount(0);
    await cliquerAilleurs(page);
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("un seul menu ouvert à la fois ; changer d'onglet garde la campagne et ferme tout", async ({ page }) => {
    await boutonActions(page, 0).click();
    await expect(page.getByRole("menu")).toHaveCount(1);
    await cliquerAilleurs(page);
    await boutonActions(page, 1).click();
    await expect(page.getByRole("menu")).toHaveCount(1);
    await expect(boutonActions(page, 0)).toHaveAttribute("aria-expanded", "false");
    await cliquerAilleurs(page);
    await ouvrirOnglet(page, "Colza");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2024 \/ 2025/);
    await expect(page).toHaveURL(/campagne=2024-2025/);
  });

  test("onglet dans l'URL : ?culture=orge-d-hiver ouvre l'orge", async ({ page }) => {
    await page.goto(`${URL_2425}&culture=orge-d-hiver`);
    await expect(onglet(page, "Orge d'hiver")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { level: 2, name: new RegExp(`Ventes de ${nomRegex("Orge d'hiver")}`) }))
      .toBeVisible();
  });
});

// ---------- 2025 / 2026 : campagne en cours, blé vendu en partie ----------

test.describe("Ventes 2025 / 2026 (vente partielle du blé)", () => {
  test("onglets (Soja compris), blé : 50 t vendues sur 102,558 t livrées → 49 %", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto("/ventes?campagne=2025-2026");
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2025 \/ 2026/);

    const noms = (await onglets(page).allTextContents()).map(espaces);
    const ordre = ["Blé", "Orge d'hiver", "Colza", "Maïs", "Soja", "Jachère"];
    expect(noms).toHaveLength(ordre.length);
    ordre.forEach((n, i) => expect(noms[i]).toMatch(new RegExp(`^${nomRegex(n)}`)));

    const ble: Culture = {
      nom: "Blé",
      sousTitre: [4, "13 890"],
      grain: ["50,0", "200,00"],
      totalNet: "13 890,37",
      lignes: [
        ["06/05/2026", G, "25,0", "4 500,00", "4 500,00", "25,0", "24 %"],
        ["03/09/2026", G, "25,0", "5 500,00", "5 500,00", "50,0", "49 %"],
        ["30/06/2026", P, "—", "288,41", "288,41", "—", "—"],
        ["30/06/2026", A, "—", "3 601,96", "3 601,96", "—", "—"],
      ],
    };
    await expect(onglet(page, "Blé")).toHaveText(sousTitreRegex(ble.sousTitre));
    await expect(onglet(page, "Blé")).toHaveAttribute("aria-selected", "true");
    await expect(panneau(page).getByText(resumeRegex(ble))).toBeVisible();
    await verifierLignes(tableauVentes(page), ble.lignes);

    // Maïs 2026 : vente sans date, livré 35,68 t (bon reconstitué à l'import du 15/12/2026) = vendu.
    await ouvrirOnglet(page, "Maïs");
    await verifierLignes(tableauVentes(page), [
      ["sans date", G, "35,7", "5 352,00", "5 352,00", "35,7", "100 %"],
      ["30/06/2026", A, "—", "1 444,44", "1 444,44", "—", "—"],
    ]);
    await pasDePlantage(page, erreurs);
  });
});

// ---------- 2026 / 2027 : campagne « En cours », vide ----------

test.describe("campagne sans vente (2026 / 2027, « En cours », vide)", () => {
  test("l'écran s'affiche sans planter", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    const reponse = await page.goto("/ventes?campagne=2026-2027");
    expect(reponse?.status(), "statut HTTP").toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Ventes/);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2026 \/ 2027/);
    await expect(tableauVentes(page)).toHaveCount(0);
    // Aucune culture dans l'assolement aujourd'hui : ni onglet ni panneau ; s'il y en a un jour, « aucune vente ».
    const tous = await onglets(page).all();
    for (const t of tous) await expect(t).toHaveText(/aucune vente/i);
    if (tous.length === 0) await expect(panneau(page)).toHaveCount(0);
    await pasDePlantage(page, erreurs);
  });
});

// ---------- Navigation ----------

test.describe("navigation vers Ventes", () => {
  test("depuis Livraisons, le menu du haut garde la campagne choisie", async ({ page }) => {
    await page.goto("/livraisons?campagne=2025-2026");
    await page.getByRole("navigation", { name: "Menu principal" }).getByRole("link", { name: "Ventes" }).click();
    await expect(page).toHaveURL(/\/ventes\?campagne=2025-2026$/);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2025 \/ 2026/);
    await expect(onglet(page, "Blé")).toBeVisible();
  });

  test("depuis Ventes, Synthèse et Livraisons gardent la campagne", async ({ page }) => {
    await page.goto(URL_2425);
    const menu = page.getByRole("navigation", { name: "Menu principal" });
    await expect(menu.getByRole("link", { name: "Synthèse" })).toHaveAttribute("href", /\/\?campagne=2024-2025$/);
    await menu.getByRole("link", { name: "Livraisons" }).click();
    await expect(page).toHaveURL(/\/livraisons\?campagne=2024-2025$/);
  });

  test("changer de campagne depuis Ventes reste sur Ventes et revient au premier onglet", async ({ page }) => {
    await page.goto(`${URL_2425}&culture=colza`);
    await page.getByRole("button", { name: "Campagne" }).click();
    await page.getByRole("listbox", { name: "Campagnes" }).getByRole("option", { name: "2023 / 2024" }).click();
    await expect(page).toHaveURL(/\/ventes\?campagne=2023-2024$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/2024/);
    await expect(onglets(page).first()).toHaveAttribute("aria-selected", "true");
  });
});
