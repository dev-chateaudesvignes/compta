import type { Page } from "@playwright/test";
import { aLaMain, bandeau, creerStock, enregistrer, expect, fait, ouvrir, saisirAchat, saisirUsage, table, test, trouver } from "./outils";

// Compléments écrits avec les corrections du 15/12/2026 : chemins que les tests des signalements ne couvrent pas.

const campagneDe = async (achat: { fields: Record<string, unknown> }) =>
  (await table("Campagnes")).find((c) => c.id === (achat.fields["Campagne"] as string[])[0])!.fields["Nom"];
const nouvelles = async (t: string) => (await table(t)).filter((x) => x.id.startsWith("recTEST"));

/** Le serveur reçoit et écrit, mais sa réponse n'arrive pas au navigateur (une seule fois). */
async function perdreLaReponse(page: Page) {
  let fois = 0;
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST" || fois++) return route.fallback();
    await route.fetch();
    await route.abort("connectionreset");
  });
}

test("S-18 « Passer à l'autre campagne » : saisie gardée, répartition recalculée, rien d'écrit avant d'enregistrer", async ({ page }) => {
  await ouvrir(page, "/achats/nouvel?campagne=2025-2026");
  await saisirAchat(page, "TEST bascule");
  await page.getByLabel("Date").fill("2019-03-15");
  await enregistrer(page).click();
  await page.getByRole("button", { name: "Passer à 2018 / 2019" }).click();
  await expect(page.locator(".campagne-formulaire:visible")).toHaveText("Campagne 2018 / 2019");
  await expect(page.getByLabel("Fournisseur / libellé")).toHaveValue("TEST bascule");
  await expect(page.getByLabel("Montant", { exact: true })).toHaveValue("100");
  await expect(page.getByText("✓ Tout est réparti")).toBeVisible();
  expect(await nouvelles("Achats")).toHaveLength(0);
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  const [a] = await nouvelles("Achats");
  expect(await campagneDe(a)).toBe("2018 / 2019");
  const c = await trouver("Campagnes", "Nom", "2018 / 2019");
  const u = await nouvelles("Usages");
  expect(u.length).toBeGreaterThan(0);
  expect(u.every((x) => (c.fields["Synthèse"] as string[]).includes((x.fields["Synthèse"] as string[])[0]))).toBe(true);
});

test("S-18 « Enregistrer dans » la campagne affichée, et « Changer la date »", async ({ page }) => {
  await ouvrir(page, "/achats/nouvel?campagne=2025-2026");
  await saisirAchat(page, "TEST garder");
  await page.getByLabel("Date").fill("2019-03-15");
  await enregistrer(page).click();
  await page.getByRole("button", { name: "Changer la date" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  expect(await nouvelles("Achats")).toHaveLength(0);
  await enregistrer(page).click();
  await page.getByRole("button", { name: "Enregistrer dans 2025 / 2026" }).click();
  await expect(fait(page)).toBeVisible();
  expect(await campagneDe((await nouvelles("Achats"))[0])).toBe("2025 / 2026");
});

test("S-18 usage daté d'une autre campagne : question aussi", async ({ page }) => {
  await creerStock();
  await ouvrir(page, "/usages/nouvel?campagne=2026-2027");
  await saisirUsage(page, "10", ["Blé"], "2026-05-01");
  await enregistrer(page).click();
  await expect(page.getByRole("alertdialog")).toContainText("2025 / 2026");
  expect(await nouvelles("Usages")).toHaveLength(0);
});

test("menu Campagne dans un formulaire : la saisie reste, la culture est celle de la nouvelle campagne", async ({ page }) => {
  await ouvrir(page, "/ventes/nouvelle?campagne=2025-2026&culture=colza");
  await page.getByLabel("Quantité nette").fill("10");
  await page.getByLabel("Montant brut").fill("4000");
  await page.locator(".bouton-campagne").click();
  await page.getByRole("option", { name: "2023 / 2024" }).click();
  await expect(page.locator(".campagne-formulaire:visible")).toHaveText("Campagne 2023 / 2024");
  await expect(page.getByLabel("Montant brut")).toHaveValue("4000");
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  const [v] = await nouvelles("Ventes");
  const s = (await table("Synthèse")).find((x) => x.id === (v.fields["Synthèse"] as string[])[0])!;
  expect(s.fields["Clé"]).toBe("Colza-2024");
});

test("S-19 depuis la synthèse, sans toucher au menu Campagne : Achats, + Nouvel achat → campagne du jour", async ({ page }) => {
  const j = new Date(), recolte = j.getMonth() >= 6 ? j.getFullYear() + 1 : j.getFullYear();
  await ouvrir(page, "/");
  await page.getByRole("link", { name: "Achats", exact: true }).click();
  await page.getByRole("link", { name: /Nouvel achat/ }).locator("visible=true").click();
  await expect(page.locator(".campagne-formulaire:visible")).toHaveText(`Campagne ${recolte - 1} / ${recolte}`);
  // Campagne choisie : gardée d'un écran à l'autre.
  await ouvrir(page, "/livraisons?campagne=2023-2024");
  await page.getByRole("link", { name: "Achats", exact: true }).click();
  await page.getByRole("link", { name: /Nouvel achat/ }).locator("visible=true").click();
  await expect(page.locator(".campagne-formulaire:visible")).toHaveText("Campagne 2023 / 2024");
});

const PERTES = [
  { nom: "vente", url: "/ventes/nouvelle?campagne=2025-2026&culture=ble", table: "Ventes", n: 1, remplir: async (p: Page) => { await p.getByLabel("Quantité nette").fill("10"); await p.getByLabel("Montant brut").fill("1800"); } },
  { nom: "livraison", url: "/livraisons/nouvelle?campagne=2025-2026&culture=ble", table: "Livraisons", n: 1, remplir: async (p: Page) => { await p.getByLabel("N° BL").fill("TEST-PERTE"); await p.getByLabel("Poids brut").fill("1000"); } },
  { nom: "aide PAC", url: "/ventes/aide-pac/nouvelle?campagne=2026-2027", table: "Ventes", n: 5, remplir: async (p: Page) => { await p.getByLabel("Montant de l'aide").fill("1000"); } },
  { nom: "achat", url: "/achats/nouvel?campagne=2026-2027", table: "Achats", n: 1, remplir: (p: Page) => saisirAchat(p, "TEST perte") },
  { nom: "usage", url: "/usages/nouvel?campagne=2026-2027", table: "Usages", n: 2, remplir: (p: Page) => saisirUsage(p, "10", ["Blé", "Colza"]) },
];
for (const f of PERTES)
  test(`réponse perdue entre le serveur et le navigateur, 2e clic : une seule fois (${f.nom})`, async ({ page }) => {
    await creerStock();
    const avant = (await table(f.table)).length;
    await ouvrir(page, f.url);
    await f.remplir(page);
    await perdreLaReponse(page);
    await enregistrer(page).click();
    await expect(bandeau(page)).toContainText("Votre saisie est toujours là");
    expect((await table(f.table)).length - avant, "écrit au 1er clic").toBe(f.n);
    await enregistrer(page).click();
    await expect(fait(page)).toBeVisible();
    expect((await table(f.table)).length - avant).toBe(f.n);
  });

test("deux ventes identiques voulues : toutes les deux enregistrées", async ({ page }) => {
  for (let i = 0; i < 2; i++) {
    await ouvrir(page, "/ventes/nouvelle?campagne=2025-2026&culture=ble");
    await page.getByLabel("Quantité nette").fill("10");
    await page.getByLabel("Montant brut").fill("1800");
    await enregistrer(page).click();
    await expect(fait(page)).toBeVisible();
  }
  expect(await nouvelles("Ventes")).toHaveLength(2);
});

test("C-06 le même achat modifié deux fois de suite par la même personne : accepté", async ({ page }) => {
  await creerStock();
  await ouvrir(page, "/achats?campagne=2026-2027&famille=engrais");
  const modifier = async (montant: string) => {
    const engrais = page.getByRole("button", { name: /^Engrais/ }).locator("visible=true").first();
    if (await engrais.count()) await engrais.click();
    await page.locator("tbody tr").filter({ hasText: "01/09/2026" }).filter({ hasText: "TEST" }).locator("button.dots:visible").first().click();
    await page.getByRole("menuitem", { name: "Modifier" }).locator("visible=true").click();
    const m = page.getByLabel("Montant produit").locator("visible=true");
    await m.waitFor();
    await page.waitForTimeout(2000);
    await m.fill(montant);
    await page.getByLabel("Total de la facture").locator("visible=true").fill(montant);
    await enregistrer(page).locator("visible=true").click();
    await expect(page.locator(".fait:visible h2")).toBeVisible();
    await page.getByRole("link", { name: "Achats", exact: true }).click();
    await page.waitForTimeout(2000);
  };
  await modifier("300");
  await modifier("400");
  expect((await trouver("Achats", "Clé facture", "2627-T01")).fields["Montant produit (€)"]).toBe(400);
});

test("C-06 modification dont la réponse s'est perdue, 2e clic : accepté (ce n'est pas un autre)", async ({ page }) => {
  await creerStock();
  await ouvrir(page, "/achats/2627-T01/modifier");
  await page.getByLabel("Montant produit").fill("300");
  await page.getByLabel("Total de la facture").fill("300");
  await perdreLaReponse(page);
  await enregistrer(page).click();
  await expect(bandeau(page)).toBeVisible();
  await page.getByLabel("Fournisseur / libellé").fill("TEST corrigé");
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  const a = await trouver("Achats", "Clé facture", "2627-T01");
  expect([a.fields["Montant produit (€)"], a.fields["Fournisseur"]]).toEqual([300, "TEST corrigé"]);
});

test("S-23 famille changée : le produit est vidé à l'écran et redemandé", async ({ page }) => {
  await creerStock();
  await ouvrir(page, "/achats/2627-T01/modifier");
  await page.getByLabel("Famille").selectOption({ label: "Fongicides" });
  await expect(page.locator(".choix-produit")).not.toContainText("TEST Urée");
  await enregistrer(page).click();
  await expect(bandeau(page)).toBeVisible();
  expect((await trouver("Achats", "Clé facture", "2627-T01")).fields["Stock produit"]).toBeTruthy();
});

test("S-23 sorties existantes : changer de produit ne supprime ni les sorties ni leur stock", async ({ page }) => {
  const { stock } = await creerStock();
  await ouvrir(page, "/usages/nouvel?campagne=2026-2027");
  await saisirUsage(page, "10");
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  await ouvrir(page, "/achats/2627-T01/modifier");
  await page.getByLabel("Famille").selectOption({ label: "Fongicides" });
  await page.getByRole("button", { name: "Produit" }).click();
  await page.locator(".option-produit").first().click();
  await enregistrer(page).click();
  await expect(bandeau(page).or(fait(page)).first()).toBeVisible();
  expect((await table("Stock produit")).some((s) => s.id === stock)).toBe(true);
  expect((await nouvelles("Usages")).every((u) => (u.fields["Stock produit"] as string[] | undefined)?.[0] === stock)).toBe(true);
});

// Campagne « En cours » sans rien dedans (T-01) : l'app n'en propose plus de vide sur Farm TEST depuis l'import 2026 / 2027.
test("campagne en cours sans achat ni usage : les écrans s'affichent vides", async ({ page }) => {
  const c = await trouver("Campagnes", "Nom", "2011 / 2012");
  await aLaMain("Campagnes", { Statut: "En cours" }, c.id);

  await ouvrir(page, "/achats?campagne=2011-2012");
  await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2011 \/ 2012/);
  await expect(page.getByText("Aucun achat pour cette famille sur la campagne.")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await page.getByRole("button", { name: /^Stock/ }).click();
  // Campagne en cours : la dernière colonne du stock est le disponible, pas le 30 juin.
  await expect(page.getByRole("columnheader").last()).toHaveText("Disponible");
  await expect(page.getByRole("cell", { name: "Rien en stock" })).toBeVisible();
  await page.getByRole("button", { name: /^Tous les achats/ }).click();
  await expect(page.getByText("Aucun achat sur la campagne.")).toBeVisible();

  await ouvrir(page, "/usages?campagne=2011-2012");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Usages\s*—\s*campagne 2011 \/ 2012/);
  await expect(page.getByText("aucun usage · 0,00 €")).toHaveCount(4);
  await expect(page.getByText("Aucun usage de cette sorte sur la campagne.")).toBeVisible();
  await page.getByRole("button", { name: /^Tous les usages/ }).click();
  await expect(page.getByText("Aucun usage sur la campagne.")).toBeVisible();
});

test("S-18 formulaire incomplet et date d'une autre campagne : les erreurs d'abord, pas la question", async ({ page }) => {
  for (const url of ["/achats/nouvel?campagne=2023-2024", "/usages/nouvel?campagne=2026-2027"]) {
    await creerStock();
    await ouvrir(page, url);
    await page.getByLabel(/^Date/).fill("2019-03-15");
    await enregistrer(page).click();
    await expect(bandeau(page)).toContainText("erreurs");
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  }
});
