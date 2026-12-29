import { expect, test } from "@playwright/test";
import { lister, supprimer } from "./airtable-test";

// Compte prévisionnel relu dans la BASE DE TEST (CLAUDE.md §7). Seuls les budgets créés ici sont supprimés à la fin.
let avant: string[] = [];
const nouveaux = async (t: string) => (await lister(t, "TRUE()")).filter((r) => !avant.includes(r.id));
const figee = (v: { fields: Record<string, unknown> }) => String(v.fields["Clé"]).endsWith("-figé");

test.beforeAll(async () => {
  avant = [...(await lister("Budgets", "TRUE()")), ...(await lister("Budget valeurs", "TRUE()"))].map((r) => r.id);
});
test.afterAll(async () => {
  for (const t of ["Budget valeurs", "Budgets"]) await supprimer(t, (await nouveaux(t)).map((r) => r.id));
});

test("créer, enregistrer, copier, vider, supprimer : relu dans Airtable", async ({ page }) => {
  test.setTimeout(180_000);
  const status = page.getByRole("status");
  const nouveau = page.getByRole("button", { name: "+ Nouveau budget" });
  const enregistrer = page.getByRole("button", { name: "Enregistrer le budget" });
  const rendement = page.getByRole("textbox", { name: "Rendement (t/ha) – Blé" });
  await page.goto("/previsionnel?campagne=2026-2027");
  const deja = await page.getByRole("tab").count();
  await nouveau.dblclick();
  await expect(page.getByRole("tab")).toHaveCount(deja + 1, { timeout: 30_000 });

  await page.getByLabel("Nom du budget").fill("TEST-AUTO budget");
  await rendement.fill("7,5");
  await page.getByRole("button", { name: "Prestations", exact: true }).click();
  await page.getByRole("textbox", { name: "Autres travaux Bonus TSA – Total" }).fill("-12,34");
  await enregistrer.click();
  await expect(status).toContainText("Budget enregistré", { timeout: 30_000 });
  const [b] = await nouveaux("Budgets");
  expect(b.fields["Nom"]).toBe("TEST-AUTO budget");
  const [campagne] = await lister("Campagnes", `{Nom}="2026 / 2027"`);
  const [ble] = await lister("Synthèse", `{Clé}="Blé-2027"`);
  expect(b.fields["Campagne"]).toEqual([campagne.id]);
  type Valeur = [synthese: string | undefined, poste: unknown, valeur: unknown];
  const trier = (l: Valeur[]) => l.sort((x, y) => `${x[1]}${x[0]}`.localeCompare(`${y[1]}${y[0]}`));
  const lues = async (id: string) =>
    trier((await lister("Budget valeurs", "TRUE()")).filter((v) => !figee(v) && (v.fields["Budget"] as string[])[0] === id).map((v) => [(v.fields["Synthèse"] as string[] | undefined)?.[0], v.fields["Poste"], v.fields["Valeur"]]));
  // Le budget créé copie les valeurs tapées du dernier budget déjà là (saisi par le client) ; les deux cases du test les remplacent.
  const precedent = ((campagne.fields["Budgets"] as string[] | undefined) ?? []).filter((id) => avant.includes(id)).at(-1);
  const reprises = (precedent ? await lues(precedent) : []).filter(([s, poste]) => poste !== "Bonus TSA" && !(s === ble.id && poste === "Rendement (t/ha)"));
  const sansRendement = trier([...reprises, [undefined, "Bonus TSA", -12.34]]);
  const attendues = trier([...sansRendement, [ble.id, "Rendement (t/ha)", 7.5]]);
  expect(await lues(b.id)).toEqual(attendues);

  await nouveau.click();
  await expect(page.getByRole("tab")).toHaveCount(deja + 2, { timeout: 30_000 });
  await expect(rendement).toHaveValue("7,5");
  await rendement.fill("");
  await enregistrer.click();
  await expect(status).toContainText("Budget enregistré", { timeout: 30_000 });
  const copie = (await nouveaux("Budgets")).find((x) => x.id !== b.id)!;
  expect(await lues(copie.id)).toEqual(sansRendement);
  expect(await lues(b.id)).toEqual(attendues);

  await page.getByRole("button", { name: "Supprimer ce budget" }).click();
  await page.getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(page.getByRole("tab")).toHaveCount(deja + 1, { timeout: 30_000 });
  expect(await nouveaux("Budgets")).toHaveLength(1);
  const restent = await nouveaux("Budget valeurs");
  expect(restent.filter((v) => !figee(v))).toHaveLength(attendues.length);
  expect(restent.every((v) => (v.fields["Budget"] as string[])[0] === b.id)).toBe(true);
  // Figé : la surface relue est celle de la Synthèse, et rien n'est à actualiser.
  expect(restent.find((v) => v.fields["Clé"] === `${b.id}-${ble.id}-Surface-figé`)?.fields["Valeur"]).toBeCloseTo(ble.fields["Surface PAC (ha)"] as number, 2);
  await expect(page.getByRole("button", { name: "Actualiser les prix et les charges" })).toHaveCount(0);
});
