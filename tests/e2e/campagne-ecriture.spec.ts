import { expect, test, type Page } from "@playwright/test";
import { creer, lister, modifier, supprimerCampagneDeTest, type Enr } from "./airtable-test";
import { pasDePlantage, surveillerErreurs } from "./outils";

// Assistant « Nouvelle campagne » relu dans la BASE DE TEST (CLAUDE.md §7) : 2027 / 2028 créée depuis 2026 / 2027,
// puis supprimée ; le statut de 2026 / 2027 et le stock au 30/06 de ses achats sont remis comme avant.
// Refuse de tourner si 2027 / 2028 existe déjà (elle pourrait contenir de vraies saisies).

test.describe.configure({ mode: "serial" });
test.setTimeout(180_000);

const AVANT = "2026 / 2027";
const NOUVELLE = "2027 / 2028";
const QTE = "Stock au 30/06 (qté)";
const EUR = "Stock au 30/06 (€)";
const CHAMP = "TEST-AUTO Champ neuf";

const campagne = async (nom: string) => (await lister("Campagnes", `{Nom}="${nom}"`))[0];
const liens = (e: Enr, k: string) => (e.fields[k] as string[] | undefined) ?? [];
const parmi = async (table: string, ids: string[]) => (await lister(table, "TRUE()")).filter((r) => ids.includes(r.id));
const total = (l: Enr[], k: string) => Math.round(l.reduce((a, r) => a + ((r.fields[k] as number | undefined) ?? 0), 0) * 100) / 100;
const suivante = (page: Page) => page.getByRole("button", { name: "Étape suivante →" }).click();

let achatsAvant: Enr[] = [];
let aNettoyer = false;

test.beforeAll(async () => {
  const c = await campagne(AVANT);
  if (await campagne(NOUVELLE)) throw new Error(`${NOUVELLE} existe déjà dans la base de test : test non lancé.`);
  if (c.fields["Statut"] !== "En cours") throw new Error(`${AVANT} n'est pas « En cours » : test non lancé.`);
  achatsAvant = await parmi("Achats", liens(c, "Achats"));
  aNettoyer = true;
});

test.afterAll(async () => {
  test.setTimeout(180_000);
  if (!aNettoyer) return;
  await supprimerCampagneDeTest(NOUVELLE);
  const c = await campagne(AVANT);
  for (const a of await parmi("Achats", liens(c, "Achats"))) {
    const v = achatsAvant.find((x) => x.id === a.id)?.fields;
    if (v && (v[QTE] !== a.fields[QTE] || v[EUR] !== a.fields[EUR])) await modifier("Achats", a.id, { [QTE]: v[QTE] ?? null, [EUR]: v[EUR] ?? null });
  }
  await modifier("Campagnes", c.id, { Statut: "En cours" });
});

test("erreurs : rien n'est écrit", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto("/nouvelle-campagne");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Nouvelle campagne ${NOUVELLE}`);
  await page.getByRole("button", { name: "+ Nouveau champ" }).click();
  await suivante(page);
  await expect(page.locator(".bandeau-erreur")).toHaveText("2 cases sont à corriger.");
  await page.getByRole("button", { name: "Retirer", exact: true }).click();
  await suivante(page);
  const cochees = page.getByRole("group", { name: /Cultures/ }).getByRole("button", { pressed: true });
  while (await cochees.count()) await cochees.first().click();
  await suivante(page);
  await expect(page.locator(".bandeau-erreur")).toHaveText("Choisissez au moins une culture.");
  expect(await campagne(NOUVELLE)).toBeUndefined();
  await pasDePlantage(page, erreurs);
});

test("création : champs, cultures, report de stock ; campagne précédente terminée", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto("/nouvelle-campagne");
  await page.getByRole("button", { name: "Reprendre Perrode" }).click();
  await page.getByRole("textbox", { name: "Surface PAC Pommier" }).fill("6,5");
  await page.getByRole("button", { name: "+ Nouveau champ" }).click();
  await page.getByRole("textbox", { name: "Nom du nouveau champ" }).fill(CHAMP);
  await page.getByRole("textbox", { name: `Surface PAC ${CHAMP}` }).fill("1,25");
  await suivante(page);
  await page.getByRole("button", { name: "Soja" }).click();
  await suivante(page);
  await page.getByRole("textbox", { name: "Quantité reportée Agave" }).fill("40");
  await page.getByRole("textbox", { name: "Quantité reportée Voliam" }).fill("0");
  const pied = (await page.locator("tfoot").innerText()).replace(/\s/g, "");
  await page.getByRole("button", { name: `Créer la campagne ${NOUVELLE}` }).click();
  await expect(page.getByRole("alertdialog")).toContainText(`La campagne ${AVANT} sera terminée`);
  await page.getByRole("button", { name: "Oui, créer" }).dblclick();
  await expect(page.getByRole("status")).toHaveText(`Campagne ${NOUVELLE} créée`, { timeout: 120_000 });
  await pasDePlantage(page, erreurs);

  const toutes = await lister("Campagnes", `{Nom}="${NOUVELLE}"`);
  expect(toutes).toHaveLength(1);
  const [n] = toutes;
  const p = await campagne(AVANT);
  expect([n.fields["Statut"], n.fields["Date de début"], n.fields["Date de fin"], p.fields["Statut"]]).toEqual(["En cours", "2027-07-01", "2028-06-30", "Terminée"]);

  const champs = await parmi("Champs", liens(n, "Champs"));
  const ha = Object.fromEntries(champs.map((c) => [c.fields["Nom"], c.fields["Surface PAC (ha)"]]));
  expect(champs).toHaveLength(16); // 16 − Perrode + le nouveau
  expect([ha["Pommier"], ha[CHAMP], ha["Perrode"], ha["Combe Martin"]]).toEqual([6.5, 1.25, undefined, 21]);
  const synthese = await parmi("Synthèse", liens(n, "Synthèse"));
  // Cultures de la campagne précédente (le client peut en ajouter dans la base de test), plus le soja coché ici.
  const reprises = (await parmi("Synthèse", liens(p, "Synthèse"))).map((s) => String(s.fields["Clé"]).replace(/-2027$/, "-2028"));
  expect(synthese.map((s) => s.fields["Clé"]).sort()).toEqual([...new Set([...reprises, "Soja-2028"])].sort());

  // Report : ouverture de la nouvelle campagne = stock au 30/06 de l'ancienne, produit par produit.
  const ouverture = await parmi("Stock produit", liens(n, "Stock produit"));
  const cloture = await parmi("Stock produit", liens(p, "Stock produit"));
  const parProduit = (l: Enr[], q: string, e: string) =>
    Object.fromEntries(l.filter((s) => s.fields[q]).map((s) => [String(s.fields["Clé"]).slice(0, -5), [Number((s.fields[q] as number).toFixed(3)), Number((s.fields[e] as number).toFixed(2))]]).sort());
  const ouv = parProduit(ouverture, "Ouverture (qté)", "Ouverture (€)");
  expect(ouv).toEqual(parProduit(cloture, QTE, EUR));
  expect(ouv["Voliam"]).toBeUndefined();
  expect(ouv["Agave"]).toEqual([40, 213.14]); // 40 × 223,80 ÷ 42
  expect(pied).toBe(`${Object.keys(ouv).length}produitsreportés${total(ouverture, "Ouverture (€)").toLocaleString("fr-FR", { minimumFractionDigits: 2 }).replace(/\s/g, "")}`);

  // Écrans de la nouvelle campagne.
  await page.getByRole("link", { name: "Faire l'assolement" }).click();
  await expect(page.locator(".bouton-campagne:visible")).toContainText(NOUVELLE);
  await page.goto("/usages/nouvel?campagne=2027-2028");
  await expect(page.getByText("Aucune culture dans cette campagne.")).toBeVisible(); // avant l'assolement
  await page.goto("/nouvelle-campagne");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nouvelle campagne 2028 / 2029");
});

test("campagne déjà commencée à la main : complétée, l'assolement est rattaché aux cultures", async ({ page }) => {
  // Comme 2026 / 2027 dans la base de travail : un champ et son assolement, ni cultures ni stock.
  await supprimerCampagneDeTest(NOUVELLE);
  await modifier("Campagnes", (await campagne(AVANT)).id, { Statut: "En cours" });
  const id = await creer("Campagnes", { Nom: NOUVELLE, Statut: "En cours", "Date de début": "2027-07-01", "Date de fin": "2028-06-30" });
  const ble = (await lister("Cultures", `{Nom}="Blé"`))[0].id;
  const champ = await creer("Champs", { Nom: "Pommier", Campagne: [id], "Surface PAC (ha)": 6 });
  const ligne = await creer("Assolement", { Clé: "Pommier-2028-Blé", Campagne: [id], Champ: [champ], Culture: [ble], "Surface (ha)": 6 });

  await page.goto("/nouvelle-campagne");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Nouvelle campagne ${NOUVELLE}`);
  await expect(page.getByRole("button", { name: "Reprendre Pommier" })).toBeDisabled();
  await expect(page.locator("tfoot")).toContainText("1 champ repris");
  await suivante(page);
  await expect(page.getByRole("button", { name: "Blé" })).toBeDisabled();
  await suivante(page);
  await page.getByRole("button", { name: `Créer la campagne ${NOUVELLE}` }).click();
  await page.getByRole("button", { name: "Oui, créer" }).click();
  await expect(page.getByRole("status")).toHaveText(`Campagne ${NOUVELLE} créée`, { timeout: 120_000 });

  const c = await campagne(NOUVELLE);
  expect(c.id).toBe(id);
  expect([c.fields["Statut"], liens(c, "Champs"), liens(c, "Synthèse").length]).toEqual(["En cours", [champ], 1]);
  const [a] = await parmi("Assolement", [ligne]);
  expect(a.fields["Synthèse"]).toEqual(liens(c, "Synthèse"));
});
