import { expect, test, type Page } from "@playwright/test";

// CLAUDE.md §7 « Sécurité » : pages refusées sans session ; aucun appel Airtable ni secret côté navigateur.

const PAGES = ["/", "/previsionnel", "/historique", "/livraisons", "/livraisons/nouvelle", "/ventes", "/ventes/nouvelle", "/ventes/aide-pac/nouvelle", "/achats", "/achats/nouvel", "/usages", "/usages/nouvel", "/admin", "/admin/parcelles/nouvelle", "/admin/champs/nouveau", "/nouvelle-campagne"];

test.describe("sans session", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const chemin of PAGES) {
    test(`${chemin} renvoie vers /connexion`, async ({ page }) => {
      await page.goto(chemin);
      await expect(page).toHaveURL(/\/connexion$/);
      await expect(page.getByLabel("Mot de passe")).toBeVisible();
    });
  }

  test("mauvais mot de passe : message, pas de session", async ({ page }) => {
    await page.goto("/connexion");
    await page.getByLabel("Mot de passe").fill("pas-le-bon-mot-de-passe");
    await page.getByRole("button", { name: "Entrer" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText("pas le bon mot de passe");
    await page.goto("/");
    await expect(page).toHaveURL(/\/connexion$/);
  });
});

/** Ouvre la page en notant les requêtes vers Airtable et le code JS reçu par le navigateur. */
async function visiter(page: Page, chemin: string) {
  const versAirtable: string[] = [];
  const scripts: Promise<string>[] = [];
  page.on("request", (r) => {
    if (/airtable\.com/i.test(new URL(r.url()).hostname)) versAirtable.push(r.url());
  });
  page.on("response", (r) => {
    if (r.request().resourceType() === "script") scripts.push(r.text().catch(() => ""));
  });
  await page.goto(chemin);
  await page.waitForLoadState("networkidle");
  return { versAirtable, scripts: await Promise.all(scripts), html: await page.content() };
}

test.describe("avec session", () => {
  for (const chemin of PAGES) {
    test(`${chemin} : aucun appel à Airtable ni secret dans le navigateur`, async ({ page }) => {
      const { versAirtable, scripts, html } = await visiter(page, chemin);
      expect(versAirtable, "requêtes du navigateur vers airtable.com").toEqual([]);

      // Les valeurs ne sont jamais affichées : seul un booléen sort du test.
      const secrets = [process.env.AIRTABLE_TOKEN, process.env.AIRTABLE_BASE_ID, process.env.AIRTABLE_BASE_ID_TEST, process.env.BUG_TOKEN, process.env.BUG_BASE_ID, process.env.SESSION_SECRET, process.env.APP_PASSWORD]
        .filter((s): s is string => !!s && s.length >= 8);
      expect(secrets.length, "secrets lus dans .env.local").toBeGreaterThan(0);
      const fuite = [html, ...scripts].some((code) => secrets.some((s) => code.includes(s)));
      expect(fuite, "un secret de .env.local apparaît dans le HTML ou le JS envoyé au navigateur").toBe(false);
    });
  }
});
