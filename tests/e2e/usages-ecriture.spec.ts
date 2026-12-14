import { expect, test, type Page } from "@playwright/test";
import { creer, lister, modifier, nettoyerAchats } from "./airtable-test";
import { nombreFr, pasDePlantage, surveillerErreurs } from "./outils";

// Formulaire Usage = sortie de stock : erreurs, création (prix moyen pondéré glissant), modification avec
// revalorisation de la sortie suivante, suppression depuis la liste — relus dans la BASE DE TEST (CLAUDE.md §7).
// Toutes les campagnes de la base sont terminées : 2025 / 2026 est rouverte pendant le test, puis refermée.
// Stock de test : « TEST-AUTO Urée » (100 kg à 200 € le 01/09/2025, 100 kg à 300 € le 01/10/2025), supprimé avant et
// après avec ses sorties.

test.describe.configure({ mode: "serial" });

const CAMPAGNE = "2025 / 2026";
const NOUVEL = "/usages/nouvel?campagne=2025-2026";
const PRODUIT = "TEST-AUTO Urée";
const enregistrer = (page: Page) => page.getByRole("button", { name: /^Enregistrer/ });
const ouvrir = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
};
const sorties = async () => {
  const stock = (await lister("Stock produit", `{Clé}="${PRODUIT}-2026"`))[0];
  const ids = (stock?.fields["Usages"] as string[] | undefined) ?? [];
  return ids.length ? lister("Usages", `OR(${ids.map((id) => `RECORD_ID()="${id}"`).join(",")})`) : [];
};
const parNumero = async () => {
  const m = new Map<string, { culture: string; quantite: number; montant: number; mode: string }[]>();
  for (const u of await sorties()) {
    const n = String(u.fields["N° sortie"]);
    m.set(n, [...(m.get(n) ?? []), {
      culture: String(u.fields["Synthèse"]),
      quantite: Number(u.fields["Quantité"]),
      montant: Number(u.fields["Montant (€)"]),
      mode: String(u.fields["Mode"]),
    }]);
  }
  return m;
};

let campagneId = "";
let premiere = "";
let seconde = "";
const achatsTest: string[] = [];

async function choisirProduit(page: Page) {
  await page.getByRole("button", { name: "Produit en stock" }).click();
  await page.getByLabel("Rechercher un produit").fill("TEST-AUTO");
  await page.getByRole("option", { name: new RegExp(PRODUIT) }).click();
}

test.beforeAll(async () => {
  await nettoyerAchats();
  const c = (await lister("Campagnes", `{Nom}="${CAMPAGNE}"`))[0];
  campagneId = c.id;
  await modifier("Campagnes", campagneId, { Statut: "En cours" });
  const produit = await creer("Produits", { Nom: PRODUIT, Famille: "Engrais", "Unité": "kg" });
  const stock = await creer("Stock produit", { "Clé": `${PRODUIT}-2026`, Produit: [produit], Campagne: [campagneId] });
  for (const [date, montant] of [["2025-09-01", 200], ["2025-10-01", 300]] as const)
    achatsTest.push(await creer("Achats", {
      Libellé: PRODUIT, Fournisseur: "TEST-AUTO Coop", Date: date, Campagne: [campagneId], Type: "Intrants", Famille: "Engrais",
      "Stock produit": [stock], "Quantité": 100, "Montant produit (€)": montant, Destination: "Mis en stock",
    }));
});
test.afterAll(async () => {
  await nettoyerAchats();
  if (campagneId) await modifier("Campagnes", campagneId, { Statut: "Terminée" });
});

test("obligatoires vides : cases en rouge, rien n'est écrit", async ({ page }) => {
  await ouvrir(page, NOUVEL);
  await enregistrer(page).click();
  await expect(page.getByRole("alert").first()).toHaveText("2 erreurs : corrigez les cases en rouge.");
  await expect(page.getByText("Choisissez un produit en stock.")).toBeVisible();
  await expect(page.getByText("La quantité ne peut pas être vide ou à 0.")).toBeVisible();
  await choisirProduit(page);
  await page.getByLabel("Quantité sortie du stock").fill("250");
  await enregistrer(page).click();
  await expect(page.getByText(/Il n.y a que 200 kg en stock\./)).toBeVisible();
  expect(await sorties()).toHaveLength(0);
});

test("créer : valeur au prix moyen, prorata sur une culture, double clic = une sortie", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrir(page, NOUVEL);
  await page.getByLabel("Date").fill("2025-09-15");
  await choisirProduit(page);
  await page.getByLabel("Quantité sortie du stock").fill("50");
  await expect(page.getByText("Disponible : 100 kg")).toBeVisible();
  await expect(page.locator(".bloc-valeur b")).toHaveText(nombreFr("100,00 €"));
  await page.locator(".coche-culture").first().click();
  await expect(page.getByText("✓ Tout est réparti")).toBeVisible();
  await enregistrer(page).dblclick();
  await expect(page.getByRole("status")).toHaveText("Usage enregistré");
  await pasDePlantage(page, erreurs);

  const m = await parNumero();
  expect(m.size).toBe(1);
  premiere = [...m.keys()][0];
  expect(premiere).toMatch(/^S-2026-\d{4}$/);
  expect(m.get(premiere)).toEqual([expect.objectContaining({ quantite: 50, montant: 100, mode: "Prorata surfaces" })]);
  const u = (await sorties())[0].fields;
  expect(u["Sorte"]).toBe("Intrants");
  expect(u["Famille"]).toBe("Engrais");
  expect(u["Date"]).toBe("2025-09-15");
});

test("créer une 2e sortie en kg sur deux cultures : 50 kg au PMP glissant = 133,33 €", async ({ page }) => {
  await ouvrir(page, NOUVEL);
  await page.getByLabel("Date").fill("2025-11-01");
  await choisirProduit(page);
  await page.getByLabel("Quantité sortie du stock").fill("50");
  await expect(page.getByText("Disponible : 150 kg")).toBeVisible();
  await expect(page.locator(".bloc-valeur b")).toHaveText(nombreFr("133,33 €"));
  await page.getByRole("button", { name: "en kg" }).click();
  const coches = page.locator(".coche-culture");
  await coches.nth(0).click();
  await coches.nth(1).click();
  const parts = page.getByLabel(/^Part /);
  await parts.nth(0).fill("30");
  await expect(page.getByText(/Total : 30 kg au lieu de 50 kg/)).toBeVisible();
  await parts.nth(1).fill("20");
  await expect(page.getByText("✓ Tout est réparti")).toBeVisible();
  await enregistrer(page).click();
  await expect(page.getByRole("status")).toHaveText("Usage enregistré");

  const m = await parNumero();
  seconde = [...m.keys()].find((k) => k !== premiere)!;
  expect(m.get(seconde)!.map((x) => [x.quantite, x.montant, x.mode]).sort()).toEqual([[20, 53.33, "Saisi"], [30, 80, "Saisi"]]);
});

test("modifier la 1re sortie (50 → 20 kg) : la 2e est recalculée au nouveau prix moyen", async ({ page }) => {
  await ouvrir(page, `/usages/${premiere}/modifier`);
  await expect(page.getByRole("heading", { name: "Modifier l'usage" })).toBeVisible();
  await expect(page.getByLabel("Quantité sortie du stock")).toHaveValue("50");
  await page.getByLabel("Quantité sortie du stock").fill("20");
  await expect(page.locator(".bloc-valeur b")).toHaveText(nombreFr("40,00 €"));
  await enregistrer(page).click();
  await expect(page.getByRole("status")).toHaveText("Usage modifié");
  await expect(page.getByText("Autres sorties recalculées")).toBeVisible();

  const m = await parNumero();
  expect(m.get(premiere)).toEqual([expect.objectContaining({ quantite: 20, montant: 40 })]);
  // 80 kg à 2 € + 100 kg à 300 € = 180 kg pour 460 € ; 50 kg = 127,78 € (30 kg : 76,67 € ; 20 kg : 51,11 €).
  expect(m.get(seconde)!.map((x) => [x.quantite, x.montant]).sort()).toEqual([[20, 51.11], [30, 76.67]]);
});

test("corriger le 1er achat (200 → 300 €) : les deux sorties sont recalculées", async ({ page }) => {
  await ouvrir(page, `/achats/${achatsTest[0]}/modifier`);
  await page.getByLabel("Montant produit").fill("300");
  await page.getByLabel("Total de la facture").fill("300");
  await enregistrer(page).click();
  await expect(page.getByRole("status")).toHaveText("Achat modifié");
  await expect(page.getByText("Sorties de stock recalculées")).toBeVisible();
  // 100 kg à 300 € : 20 kg = 60 € ; reste 80 kg (240 €) + 100 kg à 300 € = 180 kg pour 540 € ; 50 kg = 150 €.
  const m = await parNumero();
  expect(m.get(premiere)).toEqual([expect.objectContaining({ quantite: 20, montant: 60 })]);
  expect(m.get(seconde)!.map((x) => [x.quantite, x.montant]).sort()).toEqual([[20, 60], [30, 90]]);
});

test("supprimer depuis la liste : Non, garder puis Oui, supprimer", async ({ page }) => {
  await ouvrir(page, "/usages?campagne=2025-2026&sorte=intrants");
  const actions = page.getByRole("button", { name: /Actions pour l'usage TEST-AUTO Urée — 50 kg/ });
  await actions.click();
  await expect(page.getByRole("menuitem", { name: "Modifier" })).toHaveAttribute("href", `/usages/${seconde}/modifier`);
  await page.getByRole("menuitem", { name: "Supprimer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Non, garder" }).click();
  expect((await parNumero()).has(seconde)).toBe(true);
  await actions.click();
  await page.getByRole("menuitem", { name: "Supprimer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(actions).toHaveCount(0);
  const m = await parNumero();
  expect([...m.keys()]).toEqual([premiere]);
});

test("campagne terminée : pas de nouvel usage", async ({ page }) => {
  await ouvrir(page, "/usages/nouvel?campagne=2024-2025");
  await expect(page.getByText("La campagne est terminée : on ne peut plus y sortir de stock.")).toBeVisible();
  await ouvrir(page, "/usages?campagne=2024-2025");
  await expect(page.locator(".bouton-nouveau.inactif")).toBeVisible();
});

test("non-régression : après nettoyage, la campagne 24/25 garde les chiffres du FARM", async () => {
  await nettoyerAchats();
  const c = (await lister("Campagnes", `{Nom}="2024 / 2025"`))[0].fields;
  expect(c["Total chiffre d'affaires (€)"]).toBeCloseTo(102587.7, 2);
  expect(c["Résultat avant impôts"]).toBeCloseTo(6758.48, 2);
});
