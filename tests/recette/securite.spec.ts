import { test, expect } from "@playwright/test";
import { remettre } from "./outils";

test.beforeEach(() => remettre());

test("X-02 cookie de session : HttpOnly, SameSite, durée limitée", async ({ page }) => {
  await page.goto("/connexion");
  await page.getByLabel("Mot de passe").fill(process.env.APP_PASSWORD!);
  await page.getByRole("button", { name: "Entrer" }).click();
  await expect(page).not.toHaveURL(/connexion/);
  const [c] = await page.context().cookies();
  expect({ httpOnly: c.httpOnly, site: c.sameSite, limite: c.expires > 0 }).toEqual({ httpOnly: true, site: expect.stringMatching(/Lax|Strict/), limite: true });
});

test("X-03 en-têtes : l'app ne peut pas être affichée dans le cadre d'un autre site", async ({ request }) => {
  const h = (await request.get("/connexion")).headers();
  expect(`${h["x-frame-options"] ?? ""} ${h["content-security-policy"] ?? ""}`).toMatch(/DENY|SAMEORIGIN|frame-ancestors/i);
});

test("X-04 session falsifiée refusée", async ({ page, baseURL }) => {
  await page.goto("/connexion");
  await page.getByLabel("Mot de passe").fill(process.env.APP_PASSWORD!);
  await page.getByRole("button", { name: "Entrer" }).click();
  await expect(page).not.toHaveURL(/connexion/);
  const [c] = await page.context().cookies();
  await page.context().clearCookies();
  await page.context().addCookies([{ name: c.name, value: c.value.slice(0, -3) + "abc", url: baseURL! }]);
  await page.goto("/achats");
  await expect(page).toHaveURL(/connexion/);
});

// En dernier : le blocage peut empêcher de se reconnecter depuis ce poste.
test("X-01 connexion : bloquée après 3 mauvais mots de passe, même avec le bon ensuite", async ({ page }) => {
  for (let i = 1; i <= 4; i++) {
    await page.goto("/connexion");
    await page.getByLabel("Mot de passe").fill(i < 4 ? `faux-${i}` : process.env.APP_PASSWORD!);
    await page.getByRole("button", { name: "Entrer" }).click();
    await page.waitForTimeout(2500);
  }
  await expect(page).toHaveURL(/connexion/);
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText(/attend|trop|minute/i);
});
