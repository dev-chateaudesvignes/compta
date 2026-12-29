import { expect, test, type Page } from "@playwright/test";
import { compter, DATE_TEST, lister, nettoyerVentes } from "./airtable-test";
import { nombreFr, ouvrirOnglet, pasDePlantage, surveillerErreurs } from "./outils";

// Formulaires Vente et Aide PAC : création, erreurs, modification, suppression — relus dans la BASE DE TEST.
// Recette CLAUDE.md §7 (Vente, Aide PAC). Tout ce qui est créé est daté du 02/07/2003 (DATE_TEST) et supprimé à la fin.

test.describe.configure({ mode: "serial" });

const DE_TEST = `IS_SAME({Date}, "${DATE_TEST}", "day")`;
const CA = "Total chiffre d'affaires (€)";
const syntheseBle = async () => (await lister("Synthèse", `{Clé}="Blé-2025"`))[0];
const enregistrer = (page: Page) => page.getByRole("button", { name: /^Enregistrer/ });
/** Ouvre la page et attend que React ait pris la main (sinon une case remplie trop tôt est remise à zéro). */
const ouvrir = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
};

test.beforeAll(async () => {
  await nettoyerVentes();
});
test.afterAll(async () => {
  await nettoyerVentes();
});

test.describe("Vente", () => {
  test("obligatoires vides : cases en rouge, rien n'est écrit", async ({ page }) => {
    const avant = await compter("Ventes");
    await ouvrir(page, "/ventes/nouvelle?campagne=2024-2025&culture=ble");
    await expect(page.getByRole("radio", { name: "Vente de grain" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("button", { name: "Jachère" })).toBeDisabled();
    await enregistrer(page).click();
    await expect(page.getByRole("alert").first()).toHaveText("2 champs obligatoires sont vides ou à 0 : corrigez les cases en rouge.");
    await expect(page.getByText("La quantité ne peut pas être vide ou à 0.")).toBeVisible();
    await expect(page.getByText("Le montant ne peut pas être vide ou à 0.")).toBeVisible();
    expect(await compter("Ventes")).toBe(avant);
  });

  test("créer une vente de grain : net et prix moyen affichés, double clic = une vente, CA de la Synthèse à jour", async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    const caAvant = (await syntheseBle()).fields[CA] as number;
    await ouvrir(page, "/ventes/nouvelle?campagne=2024-2025&culture=ble");
    await page.getByLabel("Date").fill(DATE_TEST);
    await page.getByLabel("Quantité nette").fill("10");
    await page.getByLabel("Montant brut").fill("1 800");
    await page.getByLabel(/^Taxes/).fill("5");
    await page.getByLabel(/^Cotisations/).fill("12,5");
    await expect(page.locator(".bloc-net")).toContainText(nombreFr("1 782,50 €"));
    await expect(page.locator(".bloc-net")).toContainText(nombreFr("178,25 €/t"));

    await enregistrer(page).dblclick();
    await expect(page.getByRole("status").filter({ hasText: "Vente enregistrée" })).toBeVisible();
    await expect(page.locator(".recap")).toContainText("02/07/2003");

    const ventes = await lister("Ventes", DE_TEST);
    expect(ventes).toHaveLength(1);
    const f = ventes[0].fields;
    expect(f["Type"]).toBe("Vente de grain");
    expect(f["Quantité nette (t)"]).toBe(10);
    expect(f["Montant brut (€)"]).toBe(1800);
    expect(f["Taxes (€)"]).toBe(5);
    expect(f["Cotisations (€)"]).toBe(12.5);
    expect(f["Montant net (€)"]).toBe(1782.5);
    expect(f["Synthèse"]).toEqual([(await syntheseBle()).id]);
    await expect.poll(async () => (await syntheseBle()).fields[CA] as number).toBeCloseTo(caAvant + 1782.5, 2);
    await pasDePlantage(page, erreurs);
  });

  test("modifier : passer en paille efface la quantité, le reste ne bouge pas", async ({ page }) => {
    const [avant] = await lister("Ventes", DE_TEST);
    await ouvrir(page, `/ventes/${avant.id}/modifier`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Modifier la vente");
    await expect(page.getByLabel("Montant brut")).toHaveValue("1800");
    await page.getByRole("radio", { name: "Paille / foin" }).click();
    await expect(page.getByLabel("Quantité nette")).toHaveCount(0);
    await enregistrer(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Vente modifiée" })).toBeVisible();

    const [apres] = await lister("Ventes", DE_TEST);
    expect(apres.id).toBe(avant.id);
    expect(apres.fields["Type"]).toBe("Paille / foin");
    expect(apres.fields["Quantité nette (t)"]).toBeUndefined();
    expect(apres.fields["Montant brut (€)"]).toBe(1800);
  });

  test("supprimer depuis la liste : « Non, garder » puis « Oui, supprimer »", async ({ page }) => {
    await page.goto("/ventes?campagne=2024-2025");
    await ouvrirOnglet(page, "Blé");
    const bouton = page.getByRole("button", { name: /Actions pour la vente du 02\/07\/2003/ });
    await bouton.click();
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
    await expect(page.getByRole("alertdialog")).toContainText("02/07/2003");
    await page.getByRole("button", { name: "Non, garder" }).last().click();
    expect(await compter("Ventes", DE_TEST)).toBe(1);

    await bouton.click();
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
    await page.getByRole("button", { name: "Oui, supprimer" }).click();
    await expect(bouton).toHaveCount(0);
    expect(await compter("Ventes", DE_TEST)).toBe(0);
  });
});

test.describe("Aide PAC", () => {
  let numero = "";

  test("la répartition ne tombe pas juste : refusée, rien n'est écrit", async ({ page }) => {
    await ouvrir(page, "/ventes/aide-pac/nouvelle?campagne=2024-2025");
    await page.getByLabel("Montant de l'aide").fill("1000");
    await page.getByLabel("Montant Blé").fill("2000");
    await expect(page.locator(".reste")).toContainText(nombreFr("-1 000,00 €"));
    await enregistrer(page).click();
    await expect(page.getByRole("alert").first()).toContainText("La répartition par culture doit être égale au montant de l'aide");
    expect(await compter("Ventes", DE_TEST)).toBe(0);
  });

  test("créer : une part tapée, les autres au prorata, une part par culture", async ({ page }) => {
    await ouvrir(page, "/ventes/aide-pac/nouvelle?campagne=2024-2025");
    await page.getByLabel("Montant de l'aide").fill("1000");
    await page.getByLabel("Montant Blé").fill("500");
    await expect(page.locator(".reste")).toContainText(nombreFr("0,00 €"));
    // La date en dernier : le reste calculé prouve que React a la main. Sans date, le nettoyage ne retrouverait pas l'aide.
    await page.getByLabel(/^Date/).fill(DATE_TEST);
    await expect(page.getByLabel(/^Date/)).toHaveValue(DATE_TEST);
    await enregistrer(page).dblclick();
    await expect(page.getByRole("status").filter({ hasText: "Aide PAC enregistrée" })).toBeVisible();

    const parts = await lister("Ventes", DE_TEST);
    expect(parts.length).toBe(5); // Blé, Orge d'hiver, Colza, Maïs, Jachère
    numero = parts[0].fields["N° aide PAC"] as string;
    expect(numero).toMatch(/^PAC-2025-\d+$/);
    expect(numero).not.toBe("PAC-2025-1");
    expect(parts.every((p) => p.fields["N° aide PAC"] === numero && p.fields["Type"] === "Aides PAC")).toBe(true);
    const total = parts.reduce((a, p) => a + Math.round((p.fields["Montant brut (€)"] as number) * 100), 0);
    expect(total).toBe(100000);
    const ble = (await lister("Synthèse", `{Clé}="Blé-2025"`))[0].id;
    expect(parts.find((p) => (p.fields["Synthèse"] as string[])[0] === ble)?.fields["Montant brut (€)"]).toBe(500);
  });

  test("modifier : « Recalculer selon les surfaces » remet le prorata", async ({ page }) => {
    await ouvrir(page, `/ventes/aide-pac/${numero}/modifier`);
    await expect(page.getByLabel("Montant Blé")).toHaveValue("500");
    await page.getByRole("button", { name: "Recalculer selon les surfaces" }).click();
    await expect(page.getByLabel("Montant Blé")).toHaveValue("");
    await expect(page.getByLabel("Montant Blé")).toHaveAttribute("placeholder", nombreFr("337,29"));
    await enregistrer(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Aide PAC modifiée" })).toBeVisible();

    const parts = await lister("Ventes", DE_TEST);
    expect(parts.length).toBe(5);
    expect(parts.map((p) => p.fields["Montant brut (€)"] as number).sort((a, b) => a - b)).toEqual([80.96, 104.41, 232.42, 244.92, 337.29]);
  });

  test("supprimer l'aide : « Non, garder » puis « Oui, supprimer » enlève toutes les parts", async ({ page }) => {
    await ouvrir(page, `/ventes/aide-pac/${numero}/modifier`);
    await page.getByRole("button", { name: "Supprimer cette aide" }).click();
    await page.getByRole("button", { name: "Non, garder" }).click();
    expect(await compter("Ventes", DE_TEST)).toBe(5);
    await page.getByRole("button", { name: "Supprimer cette aide" }).click();
    await page.getByRole("button", { name: "Oui, supprimer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Aide PAC supprimée" })).toBeVisible();
    expect(await compter("Ventes", DE_TEST)).toBe(0);
  });

  test("menu « ⋯ » d'une part d'aide : ouvre « Modifier l'aide PAC »", async ({ page }) => {
    await page.goto("/ventes?campagne=2024-2025");
    await ouvrirOnglet(page, "Blé");
    await page.getByRole("button", { name: /Actions pour la vente .*Aides PAC/ }).first().click();
    await page.getByRole("menuitem", { name: "Modifier l'aide PAC" }).click();
    await expect(page).toHaveURL(/\/ventes\/aide-pac\/PAC-2025-1\/modifier$/);
    await expect(page.getByLabel("Montant de l'aide")).toHaveValue("14531,84");
  });
});
