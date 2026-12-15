import { expect, test, type Page } from "@playwright/test";
import {
  cellule,
  cliquerAilleurs,
  espaces,
  ligneDe,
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

// Écran Livraisons (docs/maquettes/Livraisons.dc.html + src/lib/calculs/livraisons.ts), campagne 2024 / 2025.
// Chiffres réels de la base de travail (mêmes que src/lib/calculs/livraisons.test.ts), décimales de la maquette :
// sous-titre d'onglet en t à 1 décimale, tableau « Rendement par champ » à 2 décimales.
// LECTURE SEULE : aucun test ne clique sur « Supprimer », « Modifier » ni « Nouvelle livraison ».

const URL_2425 = "/livraisons?campagne=2024-2025";

type Rendement = [champ: string, surfaceHa: string, livreT: string, rendementTHa: string];

const CULTURES: {
  nom: string;
  sousTitre: RegExp;
  bons: string[];
  total?: [brutKg: string, netKg: string];
  rendement: Rendement[];
  sansChamp?: string;
  totalCulture: [surfaceHa: string, livreT: string, rendementTHa: string];
}[] = [
  {
    nom: "Blé",
    sousTitre: /7\s*bons\s*·\s*153,4\s*t/,
    // Tri : date, puis n° de bon.
    bons: ["1041434640", "1041434660", "1041436710", "1041436740", "1041436780", "1041436840", "1041436890"],
    total: ["154 900", "153 351"],
    rendement: [
      ["Combe Martin", "21,00", "153,35", "7,30"],
      ["Combe Martin 0,58", "0,58", "—", "—"],
    ],
    totalCulture: ["21,58", "153,35", "7,11"],
  },
  {
    nom: "Orge d'hiver",
    sousTitre: /5\s*bons\s*·\s*85,8\s*t/,
    bons: ["1041432800", "1041432820", "1041432850", "1041432890", "1041432900"],
    total: ["87 060", "85 755"],
    rendement: [
      ["Pommier", "6,58", "37,37", "5,68"],
      ["Faulot", "4,36", "27,21", "6,24"],
      ["Quatre Vingt", "3,64", "—", "—"],
      ["Puisot", "1,09", "—", "—"],
    ],
    sansChamp: "21,18",
    totalCulture: ["15,67", "85,76", "5,47"],
  },
  {
    nom: "Colza",
    sousTitre: /5\s*bons\s*·\s*55,9\s*t/,
    bons: ["1041434220", "1041434760", "1041436350", "1041436460", "1041436500"],
    total: ["56 960", "55 889"],
    rendement: [
      ["Cerisier", "7,40", "30,92", "4,18"],
      ["Montant", "3,96", "—", "—"],
      ["Courrières 2,09", "2,09", "—", "—"],
      ["Voissière", "1,42", "5,43", "3,83"],
    ],
    sansChamp: "19,54",
    totalCulture: ["14,87", "55,89", "3,76"],
  },
  {
    nom: "Maïs",
    // Bon reconstitué à l'import du 15/12/2026 (RECONST-2025-Maïs, 45 763 kg) : pas de poids brut, champ non rattaché.
    sousTitre: /1\s*bon\s*·\s*45,8\s*t/,
    bons: ["RECONST-2025-Maïs"],
    rendement: [
      ["Courrières 5,74", "5,74", "—", "—"],
      ["Charme St Foin", "0,94", "—", "—"],
    ],
    sansChamp: "45,76",
    totalCulture: ["6,68", "45,76", "6,85"],
  },
];

// ---------- Sélecteurs ----------

/** Tableau des livraisons (celui qui a une colonne « N° BL »). */
const tableauLivraisons = (page: Page) => tableauAvec(page, "N° BL");
/** Tableau « Rendement par champ ». */
const tableauRendement = (page: Page) => tableauAvec(page, /Rendement/);

// ---------- Tests ----------

test.describe("Livraisons 2024 / 2025", () => {
  let erreurs: string[];

  test.beforeEach(async ({ page }) => {
    erreurs = surveillerErreurs(page);
    const reponse = await page.goto(URL_2425);
    expect(reponse?.status(), "statut HTTP de /livraisons").toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Livraisons/);
  });

  test.afterEach(async ({ page }) => {
    await pasDePlantage(page, erreurs);
  });

  test("titre, campagne et onglet actif du menu", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/2025/);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2024 \/ 2025/);
    await expect(page.getByRole("navigation", { name: "Menu principal" }).getByRole("link", { name: "Livraisons" }))
      .toHaveAttribute("aria-current", "page");
  });

  test("onglets : cultures dans l'ordre, sans jachère, Blé ouvert par défaut", async ({ page }) => {
    const noms = (await onglets(page).allTextContents()).map(espaces);
    expect(noms).toHaveLength(CULTURES.length);
    CULTURES.forEach((c, i) => expect(noms[i]).toMatch(new RegExp(`^${nomRegex(c.nom)}`)));
    expect(noms.join(" ")).not.toMatch(/Jachère/);
    await expect(onglet(page, "Blé")).toHaveAttribute("aria-selected", "true");
    for (const c of CULTURES.slice(1)) await expect(onglet(page, c.nom)).toHaveAttribute("aria-selected", "false");
  });

  test("sous-titres des onglets : nombre de bons et tonnage net", async ({ page }) => {
    for (const c of CULTURES) await expect(onglet(page, c.nom)).toHaveText(c.sousTitre);
  });

  for (const c of CULTURES.filter((x) => x.bons.length)) {
    test(`${c.nom} : ${c.bons.length} bons, triés, et total brut / net`, async ({ page }) => {
      await ouvrirOnglet(page, c.nom);
      await expect(page.getByRole("heading", { level: 2, name: new RegExp(`Livraisons de ${nomRegex(c.nom)}`) })).toBeVisible();
      const table = tableauLivraisons(page);
      await expect(lignes(table)).toHaveCount(c.bons.length);
      // N° de bon dans l'ordre (2e colonne : Date, N° BL, Champ…).
      await expect(lignes(table).locator("td:nth-child(2)")).toHaveText(c.bons.map((b) => new RegExp(`^\\s*${b}\\s*$`)));
      if (!c.total) return;
      const [brut, net] = c.total;
      const s = "[\\s\\u00a0\\u202f]*";
      await expect(page.getByText(new RegExp(`Total${s}:${s}${nombreFr(brut).source}${s}kg brut${s}·${s}${nombreFr(net).source}${s}kg net`)))
        .toBeVisible();
    });
  }

  test("colonnes du tableau (maquette)", async ({ page }) => {
    const entetes = (await tableauLivraisons(page).getByRole("columnheader").allTextContents()).map(espaces);
    expect(entetes.slice(0, 8)).toEqual([
      "Date", "N° BL", "Champ", "Poids brut (kg)", "Impuretés (%)", "Poids net (kg)", "Humidité (%)", "Observations",
    ]);
  });

  test("lignes : date, champ, poids au format français ; « — » sans champ", async ({ page }) => {
    const ble = ligneDe(tableauLivraisons(page), "1041434640");
    await expect(ble.getByRole("cell")).toContainText([
      "03/07/2025", "1041434640", "Combe Martin", nombreFr("24 840"), "1,0", nombreFr("24 592"),
    ]);
    await ouvrirOnglet(page, "Colza");
    const colza = ligneDe(tableauLivraisons(page), "1041434220");
    await expect(colza.getByRole("cell").nth(0)).toHaveText(/29\/06\/2025/);
    await expect(colza.getByRole("cell").nth(2)).toHaveText(/^\s*—\s*$/);
  });

  for (const c of CULTURES) {
    test(`rendement par champ : ${c.nom}`, async ({ page }) => {
      await ouvrirOnglet(page, c.nom);
      const table = tableauRendement(page);
      const attendu: string[][] = [...c.rendement];
      if (c.sansChamp) attendu.push(["Sans champ", "—", c.sansChamp, "—"]);
      attendu.push(["Total de la culture", ...c.totalCulture]);

      await expect(lignes(table)).toHaveCount(attendu.length);
      // Ordre : surface décroissante, puis « Sans champ », puis le total.
      await expect(lignes(table).locator("td:first-child")).toHaveText(attendu.map((r) => cellule(r[0])));
      for (const r of attendu) {
        await expect(ligneDe(table, r[0]).getByRole("cell"), `ligne ${r[0]}`).toHaveText(r.map(cellule));
      }
      if (!c.sansChamp) await expect(ligneDe(table, "Sans champ")).toHaveCount(0);
    });
  }

  test("Maïs 2026 / 2027 : onglet vide, message, pas de tableau de livraisons", async ({ page }) => {
    await page.goto("/livraisons?campagne=2026-2027");
    await ouvrirOnglet(page, "Maïs");
    await expect(page.getByText("Aucune livraison enregistrée pour cette culture.")).toBeVisible();
    await expect(tableauLivraisons(page)).toHaveCount(0);
    await expect(tableauRendement(page)).toBeVisible();
  });

  test("menu ⋯ : s'ouvre, propose Voir / Modifier / Supprimer, se ferme au clic ailleurs", async ({ page }) => {
    const bouton = page.getByRole("button", { name: /Actions pour le bon 1041434640/ });
    await expect(bouton).toHaveAttribute("aria-expanded", "false");
    await bouton.click();
    await expect(bouton).toHaveAttribute("aria-expanded", "true");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem")).toHaveText([/Voir le détail/, /Modifier/, /Supprimer/]);

    // Clic ailleurs (sur le titre de la page) : le menu se ferme, rien d'autre ne se passe.
    await cliquerAilleurs(page);
    await expect(page.getByRole("menu")).toBeHidden();
    await expect(bouton).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/livraisons\?campagne=2024-2025$/);
  });

  test("fenêtre « Voir le détail » : s'ouvre avec le bon, se ferme (bouton Fermer et croix)", async ({ page }) => {
    const ouvrir = async () => {
      await page.getByRole("button", { name: /Actions pour le bon 1041434640/ }).click();
      await page.getByRole("menuitem", { name: /Voir le détail/ }).click();
      const d = page.getByRole("dialog");
      await expect(d).toBeVisible();
      await expect(page.getByRole("menu")).toBeHidden();
      return d;
    };

    let detail = await ouvrir();
    await expect(detail.getByRole("heading", { name: /Livraison du 03\/07\/2025/ })).toBeVisible();
    await expect(detail).toContainText(/Blé/);
    await expect(detail).toContainText(/bon n°\s*1041434640/);
    await expect(detail).toContainText(/Poids brut/);
    await expect(detail).toContainText(new RegExp(`${nombreFr("24 840").source}\\s*kg`));
    await expect(detail).toContainText(new RegExp(`${nombreFr("24 592").source}\\s*kg`));
    // Date et N° BL sont dans le titre, pas dans la liste.
    await expect(detail.getByRole("term").filter({ hasText: /^(Date|N° BL)$/ })).toHaveCount(0);

    // Bouton « Fermer » du bas (la croix a le même nom : c'est le dernier).
    await detail.getByRole("button", { name: "Fermer", exact: true }).last().click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Croix en haut à droite.
    detail = await ouvrir();
    await detail.getByRole("button", { name: "Fermer", exact: true }).first().click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("changer d'onglet garde la campagne et ne laisse ni menu ni fenêtre ouverts", async ({ page }) => {
    await page.getByRole("button", { name: /Actions pour le bon 1041434640/ }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    // Le menu ouvert peut poser un voile : on le ferme d'abord par un clic ailleurs, comme l'utilisateur.
    await page.mouse.click(5, 880);
    await ouvrirOnglet(page, "Orge d'hiver");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2024 \/ 2025/);
    await expect(page).toHaveURL(/campagne=2024-2025/);
  });
});

test.describe("navigation vers Livraisons", () => {
  test("depuis la Synthèse, le menu garde la campagne choisie", async ({ page }) => {
    await page.goto("/?campagne=2024-2025");
    await page.getByRole("navigation", { name: "Menu principal" }).getByRole("link", { name: "Livraisons" }).click();
    await expect(page).toHaveURL(/\/livraisons\?campagne=2024-2025$/);
    await expect(onglet(page, "Blé")).toBeVisible();
  });

  test("changer de campagne depuis Livraisons reste sur Livraisons", async ({ page }) => {
    await page.goto(URL_2425);
    await page.getByRole("button", { name: "Campagne" }).click();
    await page.getByRole("listbox", { name: "Campagnes" }).getByRole("option", { name: "2023 / 2024" }).click();
    await expect(page).toHaveURL(/\/livraisons\?campagne=2023-2024$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/2024/);
  });
});

test.describe("campagne sans livraison (2026 / 2027, « En cours », vide)", () => {
  test("l'écran s'affiche sans planter", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    const reponse = await page.goto("/livraisons?campagne=2026-2027");
    expect(reponse?.status(), "statut HTTP").toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Livraisons/);
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2026 \/ 2027/);
    // Aucun bon : pas de tableau de livraisons ; les onglets éventuels disent « aucune livraison ».
    await expect(tableauLivraisons(page)).toHaveCount(0);
    for (const t of await onglets(page).all()) await expect(t).toHaveText(/aucune livraison/i);
    await pasDePlantage(page, erreurs);
  });
});
