import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  cellule,
  cliquerAilleurs,
  espaces,
  lignes,
  menuPrincipal,
  nomRegex,
  pasDePlantage,
  surveillerErreurs,
  tableauAvec,
  textes,
} from "./outils";

// Écran Usages (docs/maquettes/Usages.dc.html + src/lib/calculs/usages.ts).
// Chiffres réels de la base de travail (lus le 10/12/2026, mêmes que usages.test.ts) ; montants à 2 décimales sans
// « € » comme la maquette (n() : 2 décimales), « — » pour une culture sans usage. La ligne « Total par culture » de
// chaque onglet = rollups de la Synthèse (Total intrants, Total prestations, Total frais généraux). Bonus TSA et
// famille « Hors culture » n'ont pas d'usage : absents de l'écran.
// Onglet, recherche et tri passent par l'interface ; l'URL n'est vérifiée qu'après coup (rechargement).
// À égalité de tri, l'ordre dépend de l'ID de l'achat : les tris sont comparés sur la clé triée (date, montant,
// libellé), pas sur l'ordre exact des ex æquo.
// LECTURE SEULE : aucun test ne clique sur « Nouvel usage », « Modifier l'achat » ni « Supprimer »
// (écritures : usages-ecriture.spec.ts).

const URL_2425 = "/usages?campagne=2024-2025";

const CULTURES_2425 = ["Blé", "Orge d'hiver", "Colza", "Maïs", "Jachère"];

/** Onglets dans l'ordre : libellé, nombre de lignes, total (€), total par culture (Synthèse). */
type Onglet = { nom: string; nb: number; total: string; parCulture: string[] };
const INTRANTS: Onglet = { nom: "Intrants", nb: 78, total: "50 628,48", parCulture: ["17 261,87", "11 569,33", "15 644,79", "5 991,20", "161,29"] };
// Travaux : hors Bonus TSA (1 518,45 €, sans usage) : 16 lignes et non les 17 factures de l'écran Achats.
const TRAVAUX: Onglet = { nom: "Travaux agricoles", nb: 16, total: "24 120,90", parCulture: ["8 385,06", "6 060,33", "6 245,85", "3 292,16", "137,50"] };
const FRAIS: Onglet = { nom: "Frais généraux", nb: 58, total: "19 561,39", parCulture: ["6 597,92", "4 790,97", "4 546,40", "2 042,38", "1 583,72"] };
const TOUS: Onglet = { nom: "Tous les usages", nb: 152, total: "94 310,77", parCulture: ["32 244,85", "22 420,63", "26 437,04", "11 325,74", "1 882,51"] };
const ONGLETS_2425 = [TOUS, INTRANTS, TRAVAUX, FRAIS];

/** Ligne : date, libellé, sorte (pastille), € par culture, total. */
type Ligne = [date: string, libelle: string, sorte: string, parCulture: string[], total: string];
const I = "Intrants", T = "Travaux agricoles", F = "Frais généraux";
const tiret = "—";

// Travaux agricoles 24/25, tri par défaut (date récente d'abord ; sans date à la fin).
const TRAVAUX_2425: Ligne[] = [
  ["12/12/2026", "Broyage de Cailloux", T, ["807,41", "586,29", "556,36", "249,94", tiret], "2 200,00"],
  ["21/12/2025", "Travaux d’Automne", T, ["1 294,80", "940,20", "892,20", "400,80", tiret], "3 528,00"],
  ["21/12/2025", "Semis interculture", T, [tiret, tiret, tiret, "448,80", tiret], "448,80"],
  // Centime corrigé le 10/12 : Colza 81,79 (la maquette dit 81,78).
  ["21/12/2025", "Quad antilimace", T, ["405,57", "266,14", "81,79", tiret, tiret], "753,50"],
  ["08/09/2025", "Travaux de Printemps", T, ["1 726,40", "1 253,60", "1 189,60", "534,40", tiret], "4 704,00"],
  ["08/09/2025", "Binage", T, [tiret, tiret, tiret, "294,80", tiret], "294,80"],
  ["08/09/2025", "Broyage jachère", T, [tiret, tiret, tiret, tiret, "137,50"], "137,50"],
  ["08/09/2025", "Forfait Atland", T, ["67,16", "48,77", "46,28", "20,79", tiret], "183,00"],
  ["08/09/2025", "Forfait Abelio", T, ["29,36", "21,32", "20,23", "9,09", tiret], "80,00"],
  ["20/05/2025", "Travaux de Printemps", T, ["1 294,80", "940,20", "892,20", "400,80", tiret], "3 528,00"],
  ["20/05/2025", "Entretien bouts de champs", T, ["82,58", "59,96", "56,90", "25,56", tiret], "225,00"],
  ["14/09/2024", "Décompactage 12,8 ha", T, [tiret, tiret, "691,20", tiret, tiret], "691,20"],
  ["sans date", "Emjanbeur Insecticide", T, [tiret, tiret, tiret, "114,00", tiret], "114,00"],
  ["sans date", "Y RENAUD Moissonnage", T, ["2 503,28", "1 817,72", "1 699,40", tiret, tiret], "6 020,40"],
  ["sans date", "Y RENAUD Moissonnage", T, [tiret, tiret, tiret, "739,40", tiret], "739,40"],
  // Centime corrigé le 10/12 : Maïs 53,78.
  ["sans date", "Clause gasoil", T, ["173,70", "126,13", "119,69", "53,78", tiret], "473,30"],
];

// ---------- Sélecteurs ----------

const groupeOnglets = (page: Page) => page.getByRole("group", { name: "Choisir la sorte d'usage" });
/** Onglet de sorte dont le libellé (1er enfant) est exactement `nom`. */
const ongletSorte = (page: Page, nom: string) =>
  groupeOnglets(page).getByRole("button").filter({ has: page.getByText(nom, { exact: true }) });

async function choisirOnglet(page: Page, nom: string) {
  await ongletSorte(page, nom).click();
  await expect(ongletSorte(page, nom)).toHaveAttribute("aria-pressed", "true");
}

const tableau = (page: Page) => tableauAvec(page, "Total (€)");
/** Lignes d'usage (sans la ligne « Total par culture »). */
const lignesUsages = (page: Page) =>
  lignes(tableau(page)).filter({ hasNot: page.getByRole("cell", { name: "Total par culture", exact: true }) });
const ligneTotal = (page: Page) =>
  lignes(tableau(page)).filter({ has: page.getByRole("cell", { name: "Total par culture", exact: true }) });
const recherche = (page: Page) => page.getByLabel("Rechercher");
/** Tape le texte puis Entrée : la liste n'est filtrée qu'à la validation (menu déroulant de propositions). */
async function chercher(page: Page, texte: string) {
  await recherche(page).fill(texte);
  await recherche(page).press("Enter");
}
const tri = (page: Page) => page.getByLabel("Trier par");
const boutonActions = (l: Locator) => l.getByRole("button", { name: /^Actions pour l'usage/ });

/** Colonne (1 = Date, 2 = Libellé, 3 = Origine, 4… cultures, puis Total) des lignes affichées. */
const colonne = (page: Page, n: number) => textes(lignesUsages(page).locator(`td:nth-child(${n})`));
const libelles = (page: Page) => colonne(page, 2);
const totaux = (page: Page) => colonne(page, 4 + CULTURES_2425.length);

const nombreUsages = (n: number) => new RegExp(n === 0 ? "^\\s*aucun usage\\s*$" : `^\\s*${n} usages?\\s*$`);
const titreListe = (page: Page) => page.getByRole("heading", { level: 2 });
const compteur = (page: Page) => page.locator(".titre-liste > span");

/** « 1 234,56 » → 123456 (centimes). */
const cts = (s: string) => Math.round(Number(s.replace(/[\s  ]/g, "").replace("−", "-").replace(",", ".")) * 100);

async function verifierTotal(page: Page, o: Onglet) {
  const c = ligneTotal(page).getByRole("cell");
  await expect(c.first()).toHaveText(/^\s*Total par culture\s*$/);
  for (const [i, m] of o.parCulture.entries())
    await expect(c.nth(1 + i), `${o.nom}, total ${CULTURES_2425[i]}`).toHaveText(cellule(m));
  await expect(c.nth(1 + o.parCulture.length), `${o.nom}, total`).toHaveText(cellule(o.total));
  // Le total général est bien la somme des colonnes cultures.
  expect(o.parCulture.reduce((a, m) => a + cts(m), 0)).toBe(cts(o.total));
}

/**
 * Lignes affichées : l'ordre des dates est vérifié exactement ; à date égale l'ordre dépend de l'ID de l'achat, donc
 * le contenu des lignes (date, libellé, sorte, origine, € par culture, total) est comparé sans tenir compte des ex æquo.
 */
async function verifierLignes(page: Page, attendu: Ligne[]) {
  const rangees = lignesUsages(page);
  await expect(rangees).toHaveCount(attendu.length);
  const lues = await rangees.evaluateAll((rs) =>
    rs.map((r) => {
      const c = [...r.querySelectorAll("td")].map((td) => (td.textContent ?? "").replace(/[\s\u00a0\u202f]+/g, " ").trim());
      const sorte = (r.querySelector("td:nth-child(3) .pill2")?.textContent ?? "").trim();
      return { date: c[0], libelle: c[1], sorte, origine: c[2], montants: c.slice(3, -1) };
    }),
  );
  expect(lues.map((l) => l.date), "ordre des dates").toEqual(attendu.map((l) => l[0]));
  expect(lues.every((l) => /(Saisi avec l’achat|Report de stock \d\d\/\d\d)$/.test(l.origine)), "origine").toBe(true);
  const cle = (date: string, libelle: string, sorte: string, montants: string[]) => [date, libelle, sorte, ...montants].join(" | ");
  const obtenu = lues.map((l) => cle(l.date, l.libelle, l.sorte, l.montants)).sort();
  const voulu = attendu.map(([d, lib, so, pc, tot]) => cle(d, lib, so, [...pc, tot])).sort();
  expect(obtenu).toEqual(voulu);
}

// ---------- 2024 / 2025 ----------

test.describe("Usages 2024 / 2025", () => {
  let erreurs: string[];

  test.beforeEach(async ({ page }) => {
    erreurs = surveillerErreurs(page);
    const reponse = await page.goto(URL_2425);
    expect(reponse?.status(), "statut HTTP de /usages").toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Usages\s*—\s*campagne 2024 \/ 2025/);
  });

  test.afterEach(async ({ page }) => {
    await pasDePlantage(page, erreurs);
  });

  test("titre, campagne, onglet actif du menu, bouton Nouvel usage inactif (campagne terminée)", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2024 \/ 2025/);
    await expect(menuPrincipal(page).getByRole("link", { name: "Usages" })).toHaveAttribute("aria-current", "page");
    const nouvel = page.locator('main [aria-disabled="true"]').filter({ hasText: /Nouvel usage/ });
    await expect(nouvel).toHaveCount(1);
    await expect(nouvel).toBeVisible();
    await expect(nouvel).not.toHaveAttribute("href", /.+/);
  });

  test("onglets dans l'ordre avec « N usages · X € » ; Intrants par défaut", async ({ page }) => {
    const boutons = groupeOnglets(page).getByRole("button");
    await expect(boutons).toHaveCount(4);
    expect(await textes(boutons.locator(":scope > :first-child"))).toEqual(ONGLETS_2425.map((o) => o.nom));
    const sous = await textes(boutons.locator(":scope > :nth-child(2)"));
    expect(sous).toEqual(ONGLETS_2425.map((o) => `${o.nb} usages · ${o.total} €`));
    await expect(ongletSorte(page, "Intrants")).toHaveAttribute("aria-pressed", "true");
    await expect(groupeOnglets(page).locator('button[aria-pressed="true"]')).toHaveCount(1);
    await expect(titreListe(page)).toHaveText("Intrants");
    await expect(compteur(page)).toHaveText(nombreUsages(78));
    // Pas d'onglet « À vérifier » : aucune ligne imparfaite en 24/25.
    await expect(ongletSorte(page, "À vérifier")).toHaveCount(0);
  });

  test("colonnes : Date, Libellé, Origine, 5 cultures, Total (€), Actions", async ({ page }) => {
    await expect(tableau(page).getByRole("columnheader")).toHaveText(
      ["Date", "Libellé", "Origine", ...CULTURES_2425, "Total (€)", "Actions"].map((t) => new RegExp(`^\\s*${nomRegex(t)}\\s*$`)),
    );
  });

  for (const o of [INTRANTS, TRAVAUX, FRAIS, TOUS]) {
    test(`${o.nom} : ${o.nb} lignes, « Total par culture » = Synthèse (${o.total})`, async ({ page }) => {
      if (o !== INTRANTS) await choisirOnglet(page, o.nom);
      await expect(titreListe(page)).toHaveText(o.nom);
      await expect(compteur(page)).toHaveText(nombreUsages(o.nb));
      await expect(lignesUsages(page)).toHaveCount(o.nb);
      await verifierTotal(page, o);
      // Total de chaque ligne = Σ de ses colonnes cultures ; Σ des totaux de ligne = total général.
      const tot = await totaux(page);
      expect(tot.reduce((a, t) => a + cts(t), 0)).toBe(cts(o.total));
    });
  }

  test("Travaux agricoles : 16 lignes par date, montants à 2 décimales, « — » sans usage", async ({ page }) => {
    await choisirOnglet(page, "Travaux agricoles");
    await verifierLignes(page, TRAVAUX_2425);
  });

  test("Intrants : premières lignes (date récente d'abord) et Assurance grêle sans date à la fin", async ({ page }) => {
    const rangees = lignesUsages(page);
    const c0 = rangees.nth(0).getByRole("cell");
    await expect(c0.nth(0)).toHaveText(cellule("31/12/2025"));
    await expect(c0.nth(1)).toHaveText(cellule("NP 14.36.0 + 5 MGO 1.200 kgs"));
    await expect(c0.nth(6)).toHaveText(cellule("769,32"));
    const der = rangees.last().getByRole("cell");
    await expect(der.nth(0)).toHaveText(cellule("sans date"));
    await expect(der.nth(1)).toHaveText(cellule("Assurance Grêle"));
    for (const [i, m] of ["305,27", "331,57", "1 002,48", "213,60", tiret, "1 852,92"].entries())
      await expect(der.nth(3 + i)).toHaveText(cellule(m));
    // Agave 60 l : deux familles (Désherbants + Glyphosate) dans une seule ligne, Maïs 87,47.
    const agave = rangees.filter({ has: page.getByRole("cell", { name: "Agave 60 l", exact: true }) });
    await expect(agave).toHaveCount(1);
    for (const [i, m] of ["58,68", "42,61", "40,44", "87,47", tiret, "229,20"].entries())
      await expect(agave.getByRole("cell").nth(3 + i)).toHaveText(cellule(m));
  });

  test("Origine : « Saisi avec l’achat », reports « Report de stock 23/24 » (aucune sortie de stock dans la base)", async ({ page }) => {
    await choisirOnglet(page, "Tous les usages");
    const origines = await colonne(page, 3);
    expect(origines).toHaveLength(152);
    expect(origines.filter((o) => o.endsWith("Saisi avec l’achat")), "saisis avec l'achat").toHaveLength(133);
    expect(origines.filter((o) => o.endsWith("Report de stock 23/24")), "reports").toHaveLength(19);
    // (« Nouvel usage (sortie de stock) » est le bouton du haut : seul le tableau compte.)
    await expect(tableau(page).getByText(/Sortie de stock/i)).toHaveCount(0);
    await expect(page.getByText(/\[TEST\]/)).toHaveCount(0);
    await expect(page.getByText("à vérifier")).toHaveCount(0);
    // Pastille de sorte = onglet : 78 Intrants, 16 Travaux agricoles, 58 Frais généraux.
    const pastilles = await textes(lignesUsages(page).locator("td:nth-child(3) .pill2"));
    expect([I, T, F].map((s) => pastilles.filter((p) => p === s).length)).toEqual([78, 16, 58]);
  });

  test("Bonus TSA absent (ni ligne, ni recherche) ; aucune ligne Hors culture", async ({ page }) => {
    await choisirOnglet(page, "Tous les usages");
    await expect(page.getByText(/Bonus TSA/i)).toHaveCount(0);
    await chercher(page, "bonus");
    await expect(tableau(page)).toHaveCount(0);
    await expect(page.getByText("Aucun usage ne correspond à la recherche.")).toBeVisible();
    await expect(page.getByText(/Hors culture/i)).toHaveCount(0);
  });

  test("recherche sans accents ni majuscules ; Total par culture = lignes affichées ; aucun résultat", async ({ page }) => {
    await choisirOnglet(page, "Tous les usages");
    await chercher(page, "FEVRE");
    expect(await libelles(page)).toEqual(["Orfèvre ( 20 l -10 l)=10 l", "Orfèvre 4,5 l"]);
    await expect(compteur(page)).toHaveText(nombreUsages(2));
    // Ligne Total : une culture sans usage affiche 0,00 (pas « — »).
    await verifierTotal(page, { nom: "orfèvre", nb: 2, total: "302,01", parCulture: ["0,00", "302,01", "0,00", "0,00", "0,00"] });

    await chercher(page, "  wanaka ");
    await expect(lignesUsages(page)).toHaveCount(4);
    await verifierTotal(page, { nom: "wanaka", nb: 4, total: "751,52", parCulture: ["306,63", "189,92", "239,51", "15,46", "0,00"] });

    await chercher(page, "zzz");
    await expect(tableau(page)).toHaveCount(0);
    await expect(page.getByText("Aucun usage ne correspond à la recherche.")).toBeVisible();
    await expect(compteur(page)).toHaveText(nombreUsages(0));

    await chercher(page, "");
    await expect(lignesUsages(page)).toHaveCount(152);
  });

  test("menu déroulant : propositions de l'onglet, la frappe ne filtre pas, un clic filtre", async ({ page }) => {
    await choisirOnglet(page, "Frais généraux");
    const avant = await lignesUsages(page).count();
    await recherche(page).fill("ms");
    const menu = page.getByRole("listbox", { name: "Propositions" });
    const options = await textes(menu.getByRole("option"));
    console.log("PROPOSITIONS", options);
    expect(options.length).toBeGreaterThan(0);
    expect(options.length).toBeLessThanOrEqual(3);
    expect(options).toContain("MSA");
    await expect(lignesUsages(page), "pas de filtrage pendant la frappe").toHaveCount(avant);
    await menu.getByRole("option", { name: "MSA", exact: true }).click();
    await expect(recherche(page)).toHaveValue("MSA");
    expect((await libelles(page)).every((l) => /^MSA( Gu)?$/.test(l))).toBe(true);
    await expect(menu).toHaveCount(0);
  });

  test("la recherche s'applique dans l'onglet choisi et reste quand on change d'onglet", async ({ page }) => {
    await chercher(page, "msa");
    await expect(page.getByText("Aucun usage ne correspond à la recherche.")).toBeVisible();
    await choisirOnglet(page, "Frais généraux");
    await expect(recherche(page)).toHaveValue("msa");
    await expect(lignesUsages(page)).toHaveCount(10);
    expect((await libelles(page)).every((l) => /^MSA( Gu)?$/.test(l))).toBe(true);
  });

  test("tris de la maquette (Travaux agricoles)", async ({ page }) => {
    await choisirOnglet(page, "Travaux agricoles");
    expect(await textes(tri(page).locator("option"))).toEqual([
      "Date (récent d’abord)", "Date (ancien d’abord)", "Montant (plus grand d’abord)", "Montant (plus petit d’abord)",
      "Libellé (A → Z)", "Sorte",
    ]);
    await expect(tri(page).locator("option:checked")).toHaveText("Date (récent d’abord)");

    const dates = TRAVAUX_2425.map((l) => l[0]);
    const iso = (d: string) => (d === "sans date" ? "9" : d.split("/").reverse().join(""));
    const montants = TRAVAUX_2425.map((l) => l[4]);
    const libs = TRAVAUX_2425.map((l) => l[1]);
    const parLibelle = [...libs].sort((a, b) => a.localeCompare(b, "fr"));

    await tri(page).selectOption({ label: "Date (ancien d’abord)" });
    await expect.poll(() => colonne(page, 1)).toEqual([...dates].sort((a, b) => iso(a).localeCompare(iso(b))));
    await expect.poll(async () => (await libelles(page))[0]).toBe("Décompactage 12,8 ha");

    await tri(page).selectOption({ label: "Montant (plus grand d’abord)" });
    await expect.poll(() => totaux(page)).toEqual([...montants].sort((a, b) => cts(b) - cts(a)));
    await expect.poll(async () => (await libelles(page))[0]).toBe("Y RENAUD Moissonnage");

    await tri(page).selectOption({ label: "Montant (plus petit d’abord)" });
    await expect.poll(() => totaux(page)).toEqual([...montants].sort((a, b) => cts(a) - cts(b)));
    await expect.poll(async () => (await libelles(page))[0]).toBe("Forfait Abelio");

    await tri(page).selectOption({ label: "Libellé (A → Z)" });
    await expect.poll(() => libelles(page)).toEqual(parLibelle);
    expect(parLibelle[0]).toBe("Binage");

    // Une seule sorte : même ordre que par libellé.
    await tri(page).selectOption({ label: "Sorte" });
    await expect.poll(() => libelles(page)).toEqual(parLibelle);

    await tri(page).selectOption({ label: "Date (récent d’abord)" });
    await expect.poll(() => colonne(page, 1)).toEqual(dates);
  });

  test("tri par sorte sur Tous : Frais généraux, puis Intrants, puis Travaux agricoles", async ({ page }) => {
    await choisirOnglet(page, "Tous les usages");
    await tri(page).selectOption({ label: "Sorte" });
    const attendu = [...Array(58).fill(F), ...Array(78).fill(I), ...Array(16).fill(T)];
    await expect.poll(() => textes(lignesUsages(page).locator("td:nth-child(3) .pill2"))).toEqual(attendu);
    // Dans une sorte : libellé A → Z.
    expect((await libelles(page)).slice(0, 2)).toEqual(["AFR Autrey les Gray", "AFR Autrey les Gray"]);
  });

  test("menu ⋯ : « Modifier l’achat » seul (lien vers l'achat), pas de Supprimer ; se ferme au clic ailleurs", async ({ page }) => {
    const rangees = lignesUsages(page);
    const bouton = boutonActions(rangees.nth(0));
    await expect(bouton).toHaveAttribute("aria-label", /NP 14\.36\.0.*31\/12\/2025/);
    await expect(bouton).toHaveAttribute("aria-expanded", "false");
    await bouton.click();
    await expect(bouton).toHaveAttribute("aria-expanded", "true");
    const menu = page.getByRole("menu");
    await expect(menu).toHaveCount(1);
    await expect(menu.getByRole("menuitem")).toHaveText([/^\s*Modifier l[’']achat\s*$/]);
    await expect(menu.getByRole("menuitem")).toHaveAttribute("href", /^\/achats\/2425-[\w-]+\/modifier$/);
    await expect(menu.getByText(/Supprimer/)).toHaveCount(0);

    await cliquerAilleurs(page);
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(bouton).toHaveAttribute("aria-expanded", "false");

    // Un seul menu à la fois ; changer d'onglet ferme le menu.
    await boutonActions(rangees.nth(1)).click();
    await expect(page.getByRole("menu")).toHaveCount(1);
    await cliquerAilleurs(page);
    await boutonActions(rangees.nth(2)).click();
    await expect(page.getByRole("menu")).toHaveCount(1);
    await expect(boutonActions(rangees.nth(1))).toHaveAttribute("aria-expanded", "false");
    // Menu ouvert : le 1er clic ailleurs (même sur un onglet) ferme le menu, comme le voile de la maquette.
    await cliquerAilleurs(page);
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Oui, supprimer")).toHaveCount(0);
  });

  test("menu ⋯ d'une ligne de Frais généraux : même menu ; reports de stock (01/07/2024) sans menu", async ({ page }) => {
    await choisirOnglet(page, "Frais généraux");
    await expect(boutonActions(lignesUsages(page))).toHaveCount(58);
    await boutonActions(lignesUsages(page).nth(0)).click();
    await expect(page.getByRole("menu").getByRole("menuitem")).toHaveText([/^\s*Modifier l[’']achat\s*$/]);
    await cliquerAilleurs(page);

    // Intrants : 19 lignes « Report stock » (stock d'ouverture) ne se modifient pas ici (comme sur l'écran Achats).
    await choisirOnglet(page, "Intrants");
    await expect(boutonActions(lignesUsages(page))).toHaveCount(78 - 19);
    const reports = lignesUsages(page).filter({ has: page.getByRole("cell", { name: "01/07/2024", exact: true }) });
    await expect(reports).toHaveCount(19);
    await expect(boutonActions(reports)).toHaveCount(0);
    // Libellés des boutons uniques (même libellé, même date et même total : numérotés).
    await choisirOnglet(page, "Tous les usages");
    const noms = await lignesUsages(page).getByRole("button", { name: /^Actions pour l'usage/ }).evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label")));
    expect(new Set(noms).size, "libellés des boutons ⋯ distincts").toBe(noms.length);
  });

  test("onglet, recherche et tri gardés dans l'URL avec la campagne ; rechargement", async ({ page }) => {
    await choisirOnglet(page, "Frais généraux");
    await chercher(page, "orange");
    await tri(page).selectOption({ label: "Montant (plus grand d’abord)" });
    await expect(page).toHaveURL(/[?&]campagne=2024-2025(&|$)/);
    const avant = await libelles(page);
    expect(avant.length).toBe(11);
    expect(avant.every((l) => l === "Orange")).toBe(true);
    const totauxAvant = await totaux(page);

    await page.reload();
    await expect(ongletSorte(page, "Frais généraux")).toHaveAttribute("aria-pressed", "true");
    await expect(recherche(page)).toHaveValue("orange");
    await expect(tri(page).locator("option:checked")).toHaveText("Montant (plus grand d’abord)");
    expect(await totaux(page)).toEqual(totauxAvant);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2024 \/ 2025/);
  });
});

// ---------- 2025 / 2026 : six cultures (Soja), Synthèse ----------

test.describe("Usages 2025 / 2026", () => {
  test("colonnes avec Soja ; onglets et Total par culture = Synthèse", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto("/usages?campagne=2025-2026");
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2025 \/ 2026/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Usages\s*—\s*campagne 2025 \/ 2026/);
    const cultures = ["Blé", "Orge d'hiver", "Colza", "Maïs", "Soja", "Jachère"];
    await expect(tableau(page).getByRole("columnheader")).toHaveText(
      ["Date", "Libellé", "Origine", ...cultures, "Total (€)", "Actions"].map((t) => new RegExp(`^\\s*${nomRegex(t)}\\s*$`)),
    );

    const sous = await textes(groupeOnglets(page).getByRole("button").locator(":scope > :nth-child(2)"));
    expect(sous.map(espaces)).toEqual(["159 usages · 98 528,82 €", "93 usages · 56 191,30 €", "11 usages · 22 616,00 €", "55 usages · 19 721,52 €"]);

    const attendus: [string, number, string[], string][] = [
      ["Intrants", 93, ["12 776,51", "16 346,94", "17 583,78", "4 465,01", "4 938,82", "80,24"], "56 191,30"],
      ["Travaux agricoles", 11, ["5 447,75", "7 210,55", "7 055,32", "1 672,52", "1 092,36", "137,50"], "22 616,00"],
      ["Frais généraux", 55, ["4 139,13", "5 497,89", "4 102,47", "1 654,56", "2 971,48", "1 355,99"], "19 721,52"],
    ];
    for (const [nom, nb, parCulture, total] of attendus) {
      if (nom !== "Intrants") await choisirOnglet(page, nom);
      else await expect(ongletSorte(page, nom)).toHaveAttribute("aria-pressed", "true");
      await expect(lignesUsages(page)).toHaveCount(nb);
      const c = ligneTotal(page).getByRole("cell");
      for (const [i, m] of parCulture.entries()) await expect(c.nth(1 + i), `${nom}, ${cultures[i]}`).toHaveText(cellule(m));
      await expect(c.nth(1 + parCulture.length)).toHaveText(cellule(total));
    }
    await expect(page.getByText("à vérifier")).toHaveCount(0);
    await expect(page.getByText(/Bonus TSA/i)).toHaveCount(0);
    await pasDePlantage(page, erreurs);
  });
});

// ---------- 2026 / 2027 : campagne « En cours », vide ----------

test.describe("campagne sans usage (2026 / 2027, vide)", () => {
  test("l'écran s'affiche sans planter : onglets à 0, aucun tableau, message", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    const reponse = await page.goto("/usages?campagne=2026-2027");
    expect(reponse?.status(), "statut HTTP").toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Usages\s*—\s*campagne 2026 \/ 2027/);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2026 \/ 2027/);
    const sous = await textes(groupeOnglets(page).getByRole("button").locator(":scope > :nth-child(2)"));
    expect(sous.map(espaces)).toEqual(Array(4).fill("aucun usage · 0,00 €"));
    await expect(ongletSorte(page, "Intrants")).toHaveAttribute("aria-pressed", "true");
    await expect(tableau(page)).toHaveCount(0);
    await expect(compteur(page)).toHaveText(nombreUsages(0));
    await expect(page.getByText("Aucun usage de cette sorte sur la campagne.")).toBeVisible();
    await choisirOnglet(page, "Tous les usages");
    await expect(page.getByText("Aucun usage sur la campagne.")).toBeVisible();
    await pasDePlantage(page, erreurs);
  });
});

// ---------- Navigation ----------

test.describe("navigation vers Usages", () => {
  test("depuis Achats, le menu du haut garde la campagne choisie", async ({ page }) => {
    await page.goto("/achats?campagne=2025-2026");
    await menuPrincipal(page).getByRole("link", { name: "Usages" }).click();
    await expect(page).toHaveURL(/\/usages\?campagne=2025-2026$/);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2025 \/ 2026/);
    await expect(ongletSorte(page, "Intrants")).toHaveAttribute("aria-pressed", "true");
  });

  test("depuis Usages, Synthèse, Livraisons, Ventes et Achats gardent la campagne", async ({ page }) => {
    await page.goto(URL_2425);
    const menu = menuPrincipal(page);
    await expect(menu.getByRole("link", { name: "Synthèse" })).toHaveAttribute("href", /\/\?campagne=2024-2025$/);
    await expect(menu.getByRole("link", { name: "Livraisons" })).toHaveAttribute("href", /\/livraisons\?campagne=2024-2025$/);
    await expect(menu.getByRole("link", { name: "Ventes" })).toHaveAttribute("href", /\/ventes\?campagne=2024-2025$/);
    await menu.getByRole("link", { name: "Achats" }).click();
    await expect(page).toHaveURL(/\/achats\?campagne=2024-2025$/);
  });

  test("changer de campagne depuis Usages reste sur Usages et revient à l'onglet Intrants", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.goto(URL_2425);
    await choisirOnglet(page, "Travaux agricoles");
    await chercher(page, "binage");
    await page.getByRole("button", { name: "Campagne" }).click();
    await page.getByRole("listbox", { name: "Campagnes" }).getByRole("option", { name: "2023 / 2024" }).click();
    await expect(page).toHaveURL(/\/usages\?campagne=2023-2024$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/2023 \/ 2024/);
    await expect(ongletSorte(page, "Intrants")).toHaveAttribute("aria-pressed", "true");
    await expect(recherche(page)).toHaveValue("");
    await expect(lignesUsages(page).first()).toBeVisible();
    await pasDePlantage(page, erreurs);
  });
});
