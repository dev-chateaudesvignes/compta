import { expect, test, type Page } from "@playwright/test";
import { compter, lister, nettoyerAchats } from "./airtable-test";
import { nombreFr, pasDePlantage, surveillerErreurs } from "./outils";

// Formulaire Achat : création (2 lignes, nouveau produit, stock, usages), erreurs, modification, suppression —
// relus dans la BASE DE TEST. Recette CLAUDE.md §7 (Achat). Tout ce qui est créé commence par « TEST-AUTO » et est
// supprimé avant et après.

test.describe.configure({ mode: "serial" });

const NOUVEL = "/achats/nouvel?campagne=2024-2025";
const DE_TEST = `LEFT({Fournisseur}, 9)="TEST-AUTO"`;
const PRODUIT = "TEST-AUTO Engrais";
const enregistrer = (page: Page) => page.getByRole("button", { name: /^Enregistrer/ });
const ouvrir = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
};
const campagne2425 = async () => (await lister("Campagnes", `{Nom}="2024 / 2025"`))[0];
const usagesDe = (ids: string[]) => (ids.length ? lister("Usages", `OR(${ids.map((id) => `RECORD_ID()="${id}"`).join(",")})`) : Promise.resolve([]));

let cle = "";

test.beforeAll(async () => {
  await nettoyerAchats();
});
test.afterAll(async () => {
  await nettoyerAchats();
});

test("obligatoires vides : cases en rouge, point rouge sur l'onglet, rien n'est écrit", async ({ page }) => {
  const avant = await compter("Achats");
  await ouvrir(page, NOUVEL);
  await enregistrer(page).click();
  await expect(page.getByRole("alert").first()).toHaveText(
    "4 erreurs : corrigez les cases en rouge. Les lignes en erreur ont un point rouge.",
  );
  await expect(page.getByText("Indiquez le fournisseur ou un libellé.")).toBeVisible();
  await expect(page.getByText("Indiquez le total imprimé sur la facture.")).toBeVisible();
  await expect(page.getByText("Choisissez un produit.")).toBeVisible();
  await expect(page.getByText("Le montant ne peut pas être vide ou à 0.")).toBeVisible();
  await expect(page.getByRole("tab", { name: /Ligne 1/ })).toContainText("●");
  expect(await compter("Achats")).toBe(avant);
});

test("créer : 2 lignes (nouveau produit mis en stock + frais généraux au prorata), double clic = une facture", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrir(page, NOUVEL);
  await page.getByLabel("Date").fill("2025-03-15");
  await page.getByLabel("Fournisseur / libellé").fill("TEST-AUTO Coop");

  // Ligne 1 : nouveau produit, mis en stock.
  await page.getByRole("button", { name: "Produit" }).click();
  await page.getByRole("button", { name: "+ Nouveau produit" }).click();
  await page.getByLabel("Nom du nouveau produit").fill(PRODUIT);
  await page.getByRole("button", { name: "Créer le produit" }).click();
  await expect(page.getByRole("button", { name: "Produit" })).toHaveText(PRODUIT);
  await page.getByLabel(/^Quantité/).fill("100");
  await page.getByLabel("Montant produit").fill("200");
  await page.getByLabel(/^Taxes/).fill("10");
  await expect(page.locator(".bloc-net")).toContainText(nombreFr("210,00 €"));

  // Ligne 2 : frais généraux, toutes cultures cochées, % au prorata des surfaces (jachère comprise).
  await page.getByRole("button", { name: "+ Ajouter une ligne" }).click();
  await page.getByRole("radio", { name: "Frais généraux" }).click();
  await page.getByLabel("Famille").selectOption("MSA");
  await page.getByLabel("Libellé", { exact: true }).fill("TEST-AUTO cotisation");
  await page.getByLabel("Montant", { exact: true }).fill("63,98");
  await expect(page.getByLabel("Part Jachère")).toHaveAttribute("placeholder", nombreFr("8,1"));
  await expect(page.getByText("✓ Tout est réparti")).toBeVisible();

  await page.getByLabel("Total de la facture").fill("270");
  await expect(page.locator(".controle-total")).toContainText(nombreFr("Écart avec la facture : 3,98 €"));
  await page.getByLabel("Total de la facture").fill("273,98");
  await expect(page.locator(".controle-total")).toHaveText("✓ Égal au total de la facture");

  await enregistrer(page).dblclick();
  await expect(page.getByRole("status").filter({ hasText: "Achat enregistré" })).toBeVisible();
  await expect(page.locator(".recap")).toContainText(nombreFr("273,98 €"));

  const lignes = await lister("Achats", DE_TEST);
  expect(lignes).toHaveLength(2);
  cle = lignes[0].fields["Clé facture"] as string;
  expect(cle).toMatch(/^2425-A\d{3}$/);
  const campagne = await campagne2425();
  for (const l of lignes) {
    expect(l.fields["Clé facture"]).toBe(cle);
    expect(l.fields["Date"]).toBe("2025-03-15");
    expect(l.fields["Total facture (€)"]).toBe(273.98);
    expect(l.fields["Campagne"]).toEqual([campagne.id]);
  }
  const engrais = lignes.find((l) => l.fields["Type"] === "Intrants")!;
  const msa = lignes.find((l) => l.fields["Type"] === "Frais généraux")!;
  expect(engrais.fields).toMatchObject({ Libellé: PRODUIT, Famille: "Engrais", Quantité: 100, "Montant produit (€)": 200, "Taxes (€)": 10, Destination: "Mis en stock" });
  expect(engrais.fields["Usages"]).toBeUndefined();
  expect(msa.fields).toMatchObject({ Libellé: "TEST-AUTO cotisation", Famille: "MSA", "Montant produit (€)": 63.98, "Reste à répartir": 0 });
  expect(msa.fields["Destination"]).toBeUndefined();

  // Nouveau produit (unité de la famille) et son Stock produit de la campagne.
  const [produit] = await lister("Produits", `{Nom}="${PRODUIT}"`);
  expect(produit.fields).toMatchObject({ Famille: "Engrais", Unité: "kg" });
  const [stock] = await lister("Stock produit", `LEFT({Clé}, 9)="TEST-AUTO"`);
  expect(stock.fields).toMatchObject({ Clé: `${PRODUIT}-2025`, Produit: [produit.id], Campagne: [campagne.id], Achats: [engrais.id] });
  expect(engrais.fields["Stock produit"]).toEqual([stock.id]);

  // Usages : une part par culture = sa surface (63,98 € pour 63,98 ha), « Prorata surfaces ».
  const usages = await usagesDe(msa.fields["Usages"] as string[]);
  expect(usages.map((u) => u.fields["Montant (€)"]).sort((a, b) => (a as number) - (b as number))).toEqual([5.18, 6.68, 14.87, 15.67, 21.58]);
  for (const u of usages) expect(u.fields).toMatchObject({ Sorte: "Frais généraux", Famille: "MSA", Mode: "Prorata surfaces", Date: "2025-03-15" });
  await pasDePlantage(page, erreurs);
});

test("modifier : une culture saisie en € (les autres à 0), une ligne retirée ; usages et stock suivent", async ({ page }) => {
  await ouvrir(page, `/achats/${cle}/modifier`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Modifier l'achat");
  await expect(page.getByRole("tab")).toHaveCount(2);

  await page.getByRole("tab", { name: /TEST-AUTO cotisation/ }).click();
  await page.getByRole("button", { name: "en €" }).click();
  await page.getByLabel("Part Blé").fill("63,98");
  await expect(page.getByText("✓ Tout est réparti")).toBeVisible();

  await page.getByRole("tab", { name: new RegExp(PRODUIT) }).click();
  await page.getByRole("button", { name: "Supprimer cette ligne" }).click();
  await page.getByRole("button", { name: "Non, garder" }).click();
  await expect(page.getByRole("tab")).toHaveCount(2);
  await page.getByRole("button", { name: "Supprimer cette ligne" }).click();
  await page.getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(page.getByRole("tab")).toHaveCount(1);

  // Le total imprimé ne correspond plus : refusé tant qu'il n'est pas corrigé.
  await enregistrer(page).click();
  await expect(page.getByRole("alert").first()).toContainText("(le total des lignes ne correspond pas à la facture)");
  expect(await compter("Achats", DE_TEST)).toBe(2);
  await page.getByLabel("Total de la facture").fill("63,98");
  await enregistrer(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Achat modifié" })).toBeVisible();

  const lignes = await lister("Achats", DE_TEST);
  expect(lignes).toHaveLength(1);
  expect(lignes[0].fields).toMatchObject({ "Clé facture": cle, "Total facture (€)": 63.98, "Reste à répartir": 0 });
  const usages = await usagesDe(lignes[0].fields["Usages"] as string[]);
  expect(usages).toHaveLength(1);
  expect(usages[0].fields).toMatchObject({ "Montant (€)": 63.98, Mode: "Saisi" });
  // Le Stock produit vidé est supprimé ; le produit reste au catalogue.
  expect(await compter("Stock produit", `LEFT({Clé}, 9)="TEST-AUTO"`)).toBe(0);
  expect(await compter("Produits", `{Nom}="${PRODUIT}"`)).toBe(1);
});

test("supprimer depuis la liste : « Non, garder » puis « Oui, supprimer » enlève la facture et ses usages", async ({ page }) => {
  const [ligne] = await lister("Achats", DE_TEST);
  const usages = ligne.fields["Usages"] as string[];
  await ouvrir(page, "/achats?campagne=2024-2025&famille=frais-generaux&q=TEST-AUTO");
  const bouton = page.getByRole("button", { name: /Actions pour l'achat TEST-AUTO Coop/ });
  await bouton.click();
  await expect(page.getByRole("menuitem", { name: "Modifier" })).toHaveAttribute("href", `/achats/${cle}/modifier`);
  await page.getByRole("menuitem", { name: "Supprimer" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("TEST-AUTO Coop");
  await page.getByRole("button", { name: "Non, garder" }).last().click();
  expect(await compter("Achats", DE_TEST)).toBe(1);

  await bouton.click();
  await page.getByRole("menuitem", { name: "Supprimer" }).click();
  await page.getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(bouton).toHaveCount(0);
  expect(await compter("Achats", DE_TEST)).toBe(0);
  expect(await usagesDe(usages)).toHaveLength(0);
});

test("achat importé enregistré sans rien changer : rien n'est écrit (ni Fournisseur, ni dates des usages)", async ({ page }) => {
  const formule = `{Clé facture}="2425-049"`;
  const [avant] = await lister("Achats", formule);
  const usagesAvant = await usagesDe(avant.fields["Usages"] as string[]);
  await ouvrir(page, "/achats/2425-049/modifier");
  await enregistrer(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Achat modifié" })).toBeVisible();
  const [apres] = await lister("Achats", formule);
  expect(apres.fields).toEqual(avant.fields);
  expect((await usagesDe(apres.fields["Usages"] as string[])).map((u) => u.fields)).toEqual(usagesAvant.map((u) => u.fields));
});

test("non-régression : après nettoyage, la campagne 24/25 garde les chiffres du FARM", async () => {
  await nettoyerAchats();
  const c = (await campagne2425()).fields;
  expect(c["Total chiffre d'affaires (€)"]).toBeCloseTo(102587.7, 2);
  expect(c["Résultat avant impôts"]).toBeCloseTo(6758.48, 2);
});
