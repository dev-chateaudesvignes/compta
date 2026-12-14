import { expect, test, type Page } from "@playwright/test";
import { lister, nettoyerAdmin } from "./airtable-test";
import { pasDePlantage, surveillerErreurs } from "./outils";

// Écritures de l'écran Admin relues dans la BASE DE TEST (CLAUDE.md §7) : parcelle, champ (2025 / 2026), ligne
// d'assolement (avec renommage du champ), suppressions, cultures. Tout porte « TEST-AUTO » et est supprimé avant et après.

test.describe.configure({ mode: "serial" });

const SECTION = "TEST-AUTO 1";
const CHAMP = "TEST-AUTO Champ";
const CHAMP2 = "TEST-AUTO Champ bis";
const CULTURE = "TEST-AUTO Pois";
const ADMIN = "/admin?campagne=2025-2026";

const ouvrir = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
};
const onglet = (page: Page, nom: string) => page.getByRole("tab", { name: nom, exact: true }).click();
const un = async (table: string, formule: string) => {
  const r = await lister(table, formule);
  expect(r, `${table} ${formule}`).toHaveLength(1);
  return r[0];
};
const parcelle = () => un("Parcellaire", `{Section}="${SECTION}"`);
const enregistrerAssol = async (page: Page) => {
  await page.getByRole("button", { name: "Enregistrer l'assolement" }).click();
  // Fin de l'enregistrement : plus de bouton (ni « Enregistrement… »).
  await expect(page.getByRole("button", { name: /^Enregistre(r l'assolement|ment…)$/ })).toHaveCount(0, { timeout: 30000 });
};
const enregistrer = (page: Page) => page.getByRole("button", { name: /^Enregistrer (la parcelle|le champ|les modifications)$/ });
const menu = async (page: Page, libelle: string) => {
  await page.getByRole("button", { name: libelle, exact: true }).click();
  return page.getByRole("menu");
};

let parcelleId = "";
let champId = "";

test.beforeAll(async () => {
  await nettoyerAdmin();
});
test.afterAll(async () => {
  await nettoyerAdmin();
});

test("parcelle : cases vides en rouge, rien n'est écrit ; puis création", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrir(page, `${ADMIN}`);
  await page.getByRole("link", { name: "+ Nouvelle parcelle" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nouvelle parcelle");
  // Lieu-dit de l'écran (Au Pommier) proposé.
  await expect(page.locator("#p-lieu")).toHaveValue("Au Pommier");
  await page.locator("#p-lieu").selectOption("");
  await enregistrer(page).click();
  await expect(page.locator(".bandeau-erreur")).toHaveText(/4 erreurs : corrigez les cases en rouge\./);
  for (const id of ["p-lieu", "p-commune", "p-section", "p-pac"]) await expect(page.locator(`#${id}`)).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#p-cadastre")).toHaveAttribute("aria-invalid", "false");
  expect(await lister("Parcellaire", `{Section}="${SECTION}"`)).toHaveLength(0);

  await page.locator("#p-lieu").selectOption("Au Pommier");
  await page.locator("#p-commune").selectOption("Auvet");
  await page.locator("#p-section").fill(` ${SECTION} `);
  await page.locator("#p-pac").fill("1,2345");
  await enregistrer(page).click();
  await expect(page.getByRole("status")).toHaveText("Parcelle enregistrée");
  const p = await parcelle();
  parcelleId = p.id;
  expect(p.fields["Lieu-dit"]).toBe("Au Pommier");
  expect(p.fields["Commune"]).toBe("Auvet");
  expect(p.fields["Surface PAC (ha)"]).toBe(1.2345);
  expect(p.fields["Surface cadastre (ha)"]).toBeUndefined();

  // Section déjà prise : refusée.
  await page.getByRole("button", { name: "+ Saisir une autre parcelle" }).click();
  await page.locator("#p-commune").selectOption("Auvet");
  await page.locator("#p-section").fill(SECTION.toLowerCase());
  await page.locator("#p-pac").fill("1");
  await enregistrer(page).click();
  await expect(page.getByText("Cette section existe déjà.")).toBeVisible();
  await parcelle();
  await pasDePlantage(page, erreurs);
});

test("parcelle : Modifier depuis le menu ⋯ ; seule la surface change", async ({ page }) => {
  await ouvrir(page, `${ADMIN}&lieu=au-pommier`);
  const avant = (await parcelle()).fields;
  const m = await menu(page, `Actions pour la parcelle ${SECTION}`);
  await m.getByRole("menuitem", { name: "Modifier" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Modifier la parcelle");
  await expect(page.locator("#p-section")).toHaveValue(SECTION);
  await page.locator("#p-pac").fill("2");
  await enregistrer(page).click();
  await expect(page.getByRole("status")).toHaveText("Parcelle modifiée");
  const apres = (await parcelle()).fields;
  expect(apres["Surface PAC (ha)"]).toBe(2);
  // Champs saisis (les champs calculés suivent la surface).
  const saisis = ["Section", "Lieu-dit", "Commune", "Surface cadastre (ha)", "Propriétaire", "Fin de bail", "Champs", "Note"];
  for (const k of saisis) expect(apres[k], k).toEqual(avant[k]);
});

test("champ : création sur la campagne affichée, parcelle choisie, surface proposée", async ({ page }) => {
  await ouvrir(page, `${ADMIN}&onglet=champs`);
  await page.getByRole("link", { name: "+ Nouveau champ" }).click();
  await expect(page.getByText("Campagne 2025 / 2026")).toBeVisible();
  await enregistrer(page).click();
  await expect(page.locator(".bandeau-erreur")).toHaveText(/2 erreurs/);
  expect(await lister("Champs", `{Nom}="${CHAMP}"`)).toHaveLength(0);

  await page.locator("#c-nom").fill(CHAMP);
  await page.getByRole("button", { name: "+ Ajouter une parcelle" }).click();
  await page.getByLabel("Rechercher une parcelle").fill("TEST-AUTO");
  await page.getByRole("option", { name: new RegExp(SECTION) }).click();
  await expect(page.locator("#c-pac")).toHaveAttribute("placeholder", "2");
  await enregistrer(page).click();
  await expect(page.getByRole("status")).toHaveText("Champ enregistré");
  const c = await un("Champs", `{Nom}="${CHAMP}"`);
  champId = c.id;
  const campagne = await un("Campagnes", `{Nom}="2025 / 2026"`);
  expect(c.fields["Campagne"]).toEqual([campagne.id]);
  expect(c.fields["Parcelles"]).toEqual([parcelleId]);
  expect(c.fields["Surface PAC (ha)"]).toBe(2);
});

test("assolement : ajouter une ligne, enregistrer ; contrôle OK ; Synthèse liée", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrir(page, `${ADMIN}&onglet=assolement`);
  await expect(page.getByRole("button", { name: /Contrôle des surfaces/ })).toHaveText(/^\s*✗ Contrôle des surfaces pas OK\s*$/);
  await page.getByRole("button", { name: "+ Ajouter une ligne" }).click();
  const ligne = page.locator(".tableau-assolement tbody tr:has(select)").last();
  // Ligne vide : refusée, rien n'est écrit.
  await page.getByRole("button", { name: "Enregistrer l'assolement" }).click();
  await expect(page.locator(".bandeau-erreur")).toHaveText("1 ligne est à corriger.");
  await expect(ligne).toHaveClass(/erreur/);
  await ligne.locator("select").nth(0).selectOption({ label: CHAMP });
  await ligne.locator("select").nth(1).selectOption({ label: "Blé" });
  await ligne.locator("input").fill("2");
  await expect(page.getByRole("button", { name: /Contrôle des surfaces/ })).toHaveText(/^\s*✓ Contrôle des surfaces OK\s*$/);
  await enregistrerAssol(page);
  const a = await un("Assolement", `{Clé}="${CHAMP}-2026-Blé"`);
  const synthese = await un("Synthèse", `{Clé}="Blé-2026"`);
  expect(a.fields["Champ"]).toEqual([champId]);
  expect(a.fields["Surface (ha)"]).toBe(2);
  expect(a.fields["Synthèse"]).toEqual([synthese.id]);
  // Le champ ne peut plus être supprimé.
  await onglet(page, "Champs");
  const m = await menu(page, `Actions pour le champ ${CHAMP}`);
  await expect(m.getByRole("menuitem").nth(1)).toHaveText(/Utilisé dans l[’']assolement/);
  await pasDePlantage(page, erreurs);
});

test("champ renommé : la clé de sa ligne d'assolement suit", async ({ page }) => {
  await ouvrir(page, `/admin/champs/${champId}/modifier`);
  await expect(page.locator("#c-nom")).toHaveValue(CHAMP);
  await page.locator("#c-nom").fill(CHAMP2);
  await enregistrer(page).click();
  await expect(page.getByRole("status")).toHaveText("Champ modifié");
  await un("Assolement", `{Clé}="${CHAMP2}-2026-Blé"`);
  expect(await lister("Assolement", `{Clé}="${CHAMP}-2026-Blé"`)).toHaveLength(0);
});

test("retirer la ligne, puis supprimer le champ et la parcelle (« Oui, supprimer »)", async ({ page }) => {
  await ouvrir(page, `${ADMIN}&onglet=assolement`);
  const ligne = page.locator(".tableau-assolement tbody tr:has(select)").filter({ has: page.locator("select option:checked", { hasText: CHAMP2 }) });
  await ligne.getByRole("button", { name: "Retirer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Non, garder" }).click();
  await expect(ligne).toHaveCount(1);
  await ligne.getByRole("button", { name: "Retirer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Oui, supprimer" }).click();
  await enregistrerAssol(page);
  expect(await lister("Assolement", `{Clé}="${CHAMP2}-2026-Blé"`)).toHaveLength(0);
  await expect(page.getByRole("button", { name: /Contrôle des surfaces/ })).toHaveText(/pas OK/);

  // Parcelle encore liée au champ : suppression bloquée.
  await onglet(page, "Parcellaire");
  let m = await menu(page, `Actions pour la parcelle ${SECTION}`);
  await expect(m.getByRole("menuitem").nth(1)).toHaveText(/Rattachée au champ/);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Fermer le menu" }).click();

  await onglet(page, "Champs");
  m = await menu(page, `Actions pour le champ ${CHAMP2}`);
  await m.getByRole("menuitem", { name: "Supprimer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(page.getByRole("cell", { name: CHAMP2, exact: true })).toHaveCount(0);
  expect(await lister("Champs", `RECORD_ID()="${champId}"`)).toHaveLength(0);

  await onglet(page, "Parcellaire");
  m = await menu(page, `Actions pour la parcelle ${SECTION}`);
  await m.getByRole("menuitem", { name: "Supprimer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(page.getByRole("cell", { name: SECTION, exact: true })).toHaveCount(0);
  expect(await lister("Parcellaire", `RECORD_ID()="${parcelleId}"`)).toHaveLength(0);
});

test("cultures : nouvelle culture, nom déjà pris, Masquée, champs de la livraison", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrir(page, `${ADMIN}&onglet=cultures`);
  await page.getByRole("button", { name: "Ajouter la culture" }).click();
  await expect(page.getByText("Indiquez le nom de la culture.")).toBeVisible();
  await page.getByLabel("Nom").fill("ble");
  await page.getByRole("button", { name: "Ajouter la culture" }).click();
  await expect(page.getByText("Cette culture existe déjà.")).toBeVisible();
  expect(await lister("Cultures", `LEFT({Nom}, 9)="TEST-AUTO"`)).toHaveLength(0);

  await page.getByLabel("Nom").fill(CULTURE);
  const mesures = page.getByRole("group", { name: "Champs de la livraison", exact: true }).getByRole("button");
  await mesures.nth(1).click();
  await mesures.nth(0).click();
  await page.getByRole("button", { name: "Ajouter la culture" }).click();
  const ligne = page.locator("tr", { has: page.getByRole("cell", { name: CULTURE }) });
  await expect(ligne).toHaveCount(1);
  let c = await un("Cultures", `{Nom}="${CULTURE}"`);
  expect(c.fields["Affichée"]).toBe(true);
  expect(c.fields["Se livre"]).toBe(true);
  expect((c.fields["Mesures de livraison"] as string[]).length).toBe(2);
  expect(typeof c.fields["Ordre"]).toBe("number");
  await expect(page.getByLabel("Nom")).toHaveValue("");

  await ligne.getByRole("button", { name: "Masquée" }).click();
  await expect(ligne.getByRole("button", { name: "Masquée" })).toHaveAttribute("aria-pressed", "true");
  c = await un("Cultures", `{Nom}="${CULTURE}"`);
  expect(c.fields["Affichée"]).toBeFalsy();

  await ligne.getByRole("button", { name: /^Modifier/ }).click();
  await ligne.getByRole("group").last().getByRole("button").nth(0).click();
  await ligne.getByRole("button", { name: "Enregistrer" }).click();
  await expect(ligne.getByRole("button", { name: /^Modifier/ })).toBeVisible();
  c = await un("Cultures", `{Nom}="${CULTURE}"`);
  expect((c.fields["Mesures de livraison"] as string[]).length).toBe(1);
  await pasDePlantage(page, erreurs);
});

test("non-régression : après nettoyage, la campagne 24/25 garde les chiffres du FARM", async () => {
  await nettoyerAdmin();
  const c = (await lister("Campagnes", `{Nom}="2024 / 2025"`))[0].fields;
  expect(c["Total chiffre d'affaires (€)"]).toBeCloseTo(102587.7, 2);
  expect(c["Résultat avant impôts"]).toBeCloseTo(6758.48, 2);
});
