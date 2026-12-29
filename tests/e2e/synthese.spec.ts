import { expect, test, type Page } from "@playwright/test";
import { nombreFr } from "./outils";

// Non-régression (CLAUDE.md §7) : la Synthèse 24/25 donne les chiffres du FARM,
// CA 102 587,70 → 102 588 et résultat 6 758,48 → 6 758 (Synthèse arrondie à l'euro).

/** Cellule « Total » (2e colonne) de la ligne de tableau dont la 1re cellule est `libelle`. */
function total(page: Page, libelle: string) {
  const ligne = page
    .getByRole("row")
    .filter({ has: page.getByRole("cell", { name: libelle, exact: true }) })
    // Le titre de bloc « Résultat avant impôts » est aussi une ligne : on garde celle qui a des montants.
    .filter({ has: page.locator("td:nth-child(2)") });
  return ligne.getByRole("cell").nth(1);
}

test.describe("Synthèse 2024 / 2025", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/?campagne=2024-2025");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("2024 / 2025");
  });

  test("CA total = 102 588 (FARM 102 587,70)", async ({ page }) => {
    await expect(total(page, "Total chiffre d'affaires")).toHaveText(nombreFr("102 588", { entier: true }));
  });

  test("résultat avant impôts = 6 758 (FARM 6 758,48)", async ({ page }) => {
    await expect(total(page, "Résultat avant impôts")).toHaveText(nombreFr("6 758", { entier: true }));
  });

  test("aucune cellule « à vérifier »", async ({ page }) => {
    await expect(page.getByRole("table")).toBeVisible();
    await expect(page.getByText("à vérifier")).toHaveCount(0);
  });

  test("le menu Campagne change de campagne et la met dans l'URL", async ({ page }) => {
    const bouton = page.getByRole("button", { name: "Campagne" });
    await expect(bouton).toHaveText(/2024 \/ 2025/);
    await bouton.click();
    const liste = page.getByRole("listbox", { name: "Campagnes" });
    await expect(liste.getByRole("option", { name: "2024 / 2025" })).toHaveAttribute("aria-selected", "true");
    await liste.getByRole("option", { name: "2023 / 2024" }).click();

    await expect(page).toHaveURL(/[?&]campagne=2023-2024(&|$)/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("2023 / 2024");
    await expect(page.getByRole("button", { name: "Campagne" })).toHaveText(/2023 \/ 2024/);
    await expect(liste).toBeHidden();
  });

  test("le menu Campagne se ferme au clic ailleurs", async ({ page }) => {
    await page.getByRole("button", { name: "Campagne" }).click();
    await expect(page.getByRole("listbox", { name: "Campagnes" })).toBeVisible();
    await page.mouse.click(700, 700);
    await expect(page.getByRole("listbox", { name: "Campagnes" })).toBeHidden();
    await expect(page).toHaveURL(/campagne=2024-2025/);
  });
});

test("2025 / 2026 : Bonus TSA visible même replié, grain non vendu, barre du haut visible en descendant", async ({ page }) => {
  await page.goto("/?campagne=2025-2026");
  await expect(page.getByRole("button", { name: "Prestations", exact: true })).toHaveAttribute("aria-expanded", "false");
  await expect(total(page, "Autres travaux Bonus TSA")).toHaveText("-243");
  await expect(total(page, "Grain non vendu (t)")).toHaveText("52,558");
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 2000);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
  await expect(page.getByRole("navigation", { name: "Menu principal" })).toBeInViewport({ ratio: 1 });
});

test("Historique : mêmes chiffres que la Synthèse, au total et par culture", async ({ page }) => {
  await page.goto("/?campagne=2024-2025");
  await page.getByRole("link", { name: "Historique" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Historique");
  await expect(page.getByRole("figure")).toHaveCount(6);
  const ligne = page.getByRole("row").filter({ has: page.getByRole("cell", { name: "2024 / 2025", exact: true }) });
  await expect(ligne.getByRole("cell").nth(1)).toHaveText(nombreFr("102 588", { entier: true }));
  await expect(ligne.getByRole("cell").nth(6)).toHaveText(nombreFr("6 758", { entier: true }));
  await page.getByRole("button", { name: "Blé", exact: true }).click();
  await expect(ligne.getByRole("cell").nth(1)).not.toHaveText(nombreFr("102 588", { entier: true }));
});
