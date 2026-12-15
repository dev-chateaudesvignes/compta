import { aLaMain, bandeau, creerStock, enregistrer, expect, fait, fautes, journal, nouveauProduit, ouvrir, saisirAchat, saisirUsage, table, test, trouver, usagesDuStock, type Faute } from "./outils";

// Pannes réseau / Airtable (CLAUDE.md §7 « Écritures en plusieurs requêtes »), concurrence.

const PLANTAGE = /couldn.t load|Application error|went wrong|server error|This page/i;

test("P-01 coupure internet au clic sur Enregistrer : message clair, la saisie reste à l'écran", async ({ page, context }) => {
  await ouvrir(page, "/livraisons/nouvelle?campagne=2025-2026&culture=ble");
  await page.getByLabel("N° BL").fill("TEST-1");
  await page.getByLabel("Poids brut").fill("1000");
  await context.setOffline(true);
  await enregistrer(page).click();
  await page.waitForTimeout(2500);
  await expect(page.locator("body")).not.toContainText(PLANTAGE);
  await expect(page.getByLabel("N° BL")).toHaveValue("TEST-1");
  await expect(bandeau(page)).toBeVisible();
});

test("P-02 coupure internet pendant « Oui, supprimer » : message, pas de plantage", async ({ page, context }) => {
  await ouvrir(page, "/livraisons?campagne=2025-2026");
  await page.locator("button.dots").first().click();
  await page.getByRole("menuitem", { name: "Supprimer" }).click();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Oui, supprimer" }).click();
  await page.waitForTimeout(2500);
  await expect(page.locator("body")).not.toContainText(PLANTAGE);
});

for (const [nom, url] of [["Synthèse", "/"], ["Achats", "/achats"]] as const)
  test(`P-03 Airtable en panne à l'ouverture de ${nom} : message en français, menu encore là`, async ({ page }) => {
    test.setTimeout(90_000);
    await fautes([{ method: "LECTURE", fois: 999, mode: "500" }]);
    await page.goto(url);
    await expect(page.locator(".chargement")).toHaveCount(0, { timeout: 60_000 });
    const t = await page.locator("body").innerText();
    await fautes([]);
    expect(t).not.toMatch(PLANTAGE);
    expect(t).toMatch(/Réessay/i);
  });

test("P-04 adresse inconnue : page en français avec un retour", async ({ page }) => {
  await page.goto("/nimporte-quoi");
  await expect(page.locator("body")).not.toContainText(/could not be found/i);
});

test("P-05 vente écrite mais réponse perdue, puis 2e clic : une seule vente", async ({ page }) => {
  const avant = (await table("Ventes")).length;
  await ouvrir(page, "/ventes/nouvelle?campagne=2025-2026&culture=ble");
  await page.getByLabel("Quantité nette").fill("10");
  await page.getByLabel("Montant brut").fill("1800");
  await fautes([{ method: "POST", table: "Ventes", mode: "ecrit-puis-500" }]);
  await enregistrer(page).click();
  await expect(bandeau(page)).toBeVisible();
  const message = await bandeau(page).innerText();
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  expect((await table("Ventes")).length - avant, `message affiché : ${message}`).toBe(1);
});

test("P-06 livraison écrite mais réponse perdue : le message ne dit pas « rien n'a été changé »", async ({ page }) => {
  await ouvrir(page, "/livraisons/nouvelle?campagne=2025-2026&culture=ble");
  await page.getByLabel("N° BL").fill("TEST-P06");
  await page.getByLabel("Poids brut").fill("1000");
  await fautes([{ method: "POST", table: "Livraisons", mode: "ecrit-puis-500" }]);
  await enregistrer(page).click();
  await expect(bandeau(page)).toBeVisible();
  expect((await table("Livraisons")).filter((l) => l.fields["N° BL"] === "TEST-P06")).toHaveLength(1);
  await expect(bandeau(page)).not.toContainText("rien n'a été changé");
});

test("P-07 champ renommé, panne avant la mise à jour des clés, 2e clic : clés d'assolement à jour", async ({ page }) => {
  const campagne = await trouver("Campagnes", "Nom", "2026 / 2027");
  const a = (await table("Assolement")).find((x) => (x.fields["Campagne"] as string[]).includes(campagne.id))!;
  await ouvrir(page, `/admin/champs/${(a.fields["Champ"] as string[])[0]}/modifier`);
  await page.locator("#c-nom").fill("TEST Renommé");
  await fautes([{ method: "PATCH", table: "Assolement", fois: 5, mode: "500" }]);
  await enregistrer(page).click();
  await expect(bandeau(page)).toBeVisible({ timeout: 40_000 });
  await fautes([]);
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  const apres = (await table("Assolement")).find((x) => x.id === a.id)!;
  expect(apres.fields["Clé"]).toContain("TEST Renommé-2027-");
});

const modes: Faute["mode"][] = ["429", "ecrit-puis-500"];
for (const mode of modes)
  test(`P-08 nouvel achat coupé à CHAQUE création (${mode}), 2e clic : une facture, pas de doublon, usages justes`, async ({ page }) => {
    test.setTimeout(240_000);
    const ko: string[] = [];
    const etapes = ["Produits", "Stock produit", "Achats", "Usages"];
    for (const t of etapes) {
      await fautes([]);
      const nom = `TEST ${mode} ${t}`;
      await ouvrir(page, "/achats/nouvel?campagne=2026-2027");
      await page.getByLabel("Fournisseur / libellé").fill(nom);
      await nouveauProduit(page, `Produit ${nom}`);
      await page.getByLabel(/^Quantité/).fill("10");
      await page.getByLabel("Montant produit").fill("100");
      await page.getByRole("radio", { name: "Usage immédiat" }).click();
      await page.getByLabel("Total de la facture").fill("100");
      await fautes([{ method: "POST", table: t, fois: mode === "429" ? 1 : 1, mode }]);
      await enregistrer(page).click();
      await expect(bandeau(page).or(fait(page))).toBeVisible({ timeout: 30_000 });
      if (await bandeau(page).isVisible()) { await enregistrer(page).click(); await expect(fait(page)).toBeVisible({ timeout: 20_000 }); }
      const l = (await table("Achats")).filter((a) => a.fields["Fournisseur"] === nom);
      const u = (await table("Usages")).filter((x) => l.some((a) => (x.fields["Achat"] as string[] | undefined)?.includes(a.id)));
      const somme = Math.round(u.reduce((a, x) => a + Number(x.fields["Montant (€)"]), 0) * 100) / 100;
      const p = (await table("Produits")).filter((x) => x.fields["Nom"] === `Produit ${nom}`).length;
      const s = (await table("Stock produit")).filter((x) => String(x.fields["Clé"]).startsWith(`Produit ${nom}`)).length;
      const orphelins = (await table("Usages")).filter((x) => x.id.startsWith("recTEST") && !(x.fields["Achat"] as string[] | undefined)?.length).length;
      if (l.length !== 1 || somme !== 100 || p !== 1 || s !== 1 || orphelins) ko.push(`${t} : lignes ${l.length}, usages ${somme} €, produits ${p}, stocks ${s}, usages orphelins ${orphelins}`);
    }
    expect(ko).toEqual([]);
  });

test("P-09 modifier un achat, panne à chaque étape : le 2e clic termine juste", async ({ page }) => {
  test.setTimeout(240_000);
  const ko: string[] = [];
  for (const f of [{ method: "PATCH", table: "Achats" }, { method: "PATCH", table: "Usages" }, { method: "DELETE", table: "Usages" }] as const) {
    await fautes([]);
    const nom = `TEST mod ${f.method} ${f.table}`;
    await ouvrir(page, "/achats/nouvel?campagne=2026-2027");
    await saisirAchat(page, nom);
    await enregistrer(page).click();
    await expect(fait(page)).toBeVisible();
    const cle = (await table("Achats")).find((a) => a.fields["Fournisseur"] === nom)!.fields["Clé facture"];
    await ouvrir(page, `/achats/${cle}/modifier`);
    await page.getByLabel("Montant", { exact: true }).fill("200");
    await page.getByLabel("Total de la facture").fill("200");
    await page.locator(".coche-culture").filter({ hasText: "Jachère" }).click();
    await fautes([{ ...f, fois: 5, mode: "500" }]);
    await enregistrer(page).click();
    await expect(bandeau(page)).toBeVisible({ timeout: 40_000 });
    await fautes([]);
    await enregistrer(page).click();
    await expect(fait(page)).toBeVisible({ timeout: 20_000 });
    const l = (await table("Achats")).filter((a) => a.fields["Clé facture"] === cle);
    const u = (await table("Usages")).filter((x) => (x.fields["Achat"] as string[] | undefined)?.includes(l[0]?.id));
    const somme = Math.round(u.reduce((a, x) => a + Number(x.fields["Montant (€)"]), 0) * 100) / 100;
    if (l.length !== 1 || somme !== 200 || u.length !== 4) ko.push(`${f.method} ${f.table} : lignes ${l.length}, usages ${u.length} pour ${somme} €`);
  }
  expect(ko).toEqual([]);
});

test("P-10 sortie de stock et aide PAC : réponse perdue, 2e clic : pas de doublon", async ({ page }) => {
  const { stock } = await creerStock();
  await ouvrir(page, "/usages/nouvel?campagne=2026-2027");
  await saisirUsage(page, "40", ["Blé", "Colza"]);
  await fautes([{ method: "POST", table: "Usages", mode: "ecrit-puis-500" }]);
  await enregistrer(page).click();
  await expect(bandeau(page)).toContainText("arrêté en route");
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  expect(await usagesDuStock(stock)).toHaveLength(2);
  const avant = (await table("Ventes")).length;
  await ouvrir(page, "/ventes/aide-pac/nouvelle?campagne=2026-2027");
  await page.getByLabel("Montant de l'aide").fill("1000");
  await fautes([{ method: "POST", table: "Ventes", mode: "ecrit-puis-500" }]);
  await enregistrer(page).click();
  await expect(bandeau(page)).toContainText("arrêté en route");
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  expect((await table("Ventes")).length - avant).toBe(5);
});

test("P-11 session expirée au moment d'enregistrer : la saisie n'est pas perdue sans un mot", async ({ page, context }) => {
  await ouvrir(page, "/livraisons/nouvelle?campagne=2025-2026&culture=ble");
  await page.getByLabel("N° BL").fill("TEST-11");
  await page.getByLabel("Poids brut").fill("1000");
  await context.clearCookies();
  await enregistrer(page).click();
  await page.waitForTimeout(2000);
  const t = await page.locator("body").innerText();
  expect(t).toMatch(/reconnect|session|expir/i);
});

// ---------- Deux personnes (ou deux onglets) en même temps ----------

test("C-01 deux achats enregistrés en même temps : deux factures, rien de perdu", async ({ page, context }) => {
  const p2 = await context.newPage();
  for (const [p, n] of [[page, "TEST Un"], [p2, "TEST Deux"]] as const) { await ouvrir(p, "/achats/nouvel?campagne=2026-2027"); await saisirAchat(p, n); }
  await Promise.all([enregistrer(page).click(), enregistrer(p2).click()]);
  await Promise.all([expect(fait(page)).toBeVisible(), expect(fait(p2)).toBeVisible()]);
  const l = (await table("Achats")).filter((a) => /^TEST (Un|Deux)$/.test(String(a.fields["Fournisseur"])));
  expect(l.map((a) => a.fields["Fournisseur"]).sort()).toEqual(["TEST Deux", "TEST Un"]);
  expect(new Set(l.map((a) => a.fields["Clé facture"])).size, "clés facture différentes").toBe(2);
});

test("C-02 deux sorties de stock en même temps : deux N° et le stock n'est pas dépassé", async ({ page, context }) => {
  const { stock } = await creerStock();
  const p2 = await context.newPage();
  for (const [p, c] of [[page, "Blé"], [p2, "Colza"]] as const) { await ouvrir(p, "/usages/nouvel?campagne=2026-2027"); await saisirUsage(p, "40", [c]); }
  await Promise.all([enregistrer(page).click(), enregistrer(p2).click()]);
  await Promise.all([expect(fait(page)).toBeVisible(), expect(fait(p2)).toBeVisible()]);
  const u = await usagesDuStock(stock);
  expect(u).toHaveLength(2);
  expect(new Set(u.map((x) => x.fields["N° sortie"])).size, "N° sortie différents").toBe(2);
});

test("C-03 deux aides PAC en même temps : deux N°", async ({ page, context }) => {
  const avant = new Set((await table("Ventes")).map((v) => v.id));
  const p2 = await context.newPage();
  for (const [p, m] of [[page, "1000"], [p2, "2000"]] as const) { await ouvrir(p, "/ventes/aide-pac/nouvelle?campagne=2026-2027"); await p.getByLabel("Montant de l'aide").fill(m); }
  await Promise.all([enregistrer(page).click(), enregistrer(p2).click()]);
  await Promise.all([expect(fait(page)).toBeVisible(), expect(fait(p2)).toBeVisible()]);
  const v = (await table("Ventes")).filter((x) => !avant.has(x.id));
  expect(Math.round(v.reduce((a, x) => a + Number(x.fields["Montant brut (€)"]), 0))).toBe(3000);
  expect(new Set(v.map((x) => x.fields["N° aide PAC"])).size).toBe(2);
});

test("C-04 assolement ouvert dans deux onglets : enregistrer le 2e n'efface pas en silence la ligne ajoutée dans le 1er", async ({ page, context }) => {
  const campagne = await trouver("Campagnes", "Nom", "2026 / 2027");
  const champ = await aLaMain("Champs", { Nom: "TEST Champ", Campagne: [campagne.id], "Surface PAC (ha)": 2 });
  const p2 = await context.newPage();
  for (const p of [page, p2]) await ouvrir(p, "/admin?campagne=2026-2027&onglet=assolement");
  await page.getByRole("button", { name: "+ Ajouter une ligne" }).click();
  const l = page.locator(".tableau-assolement tbody tr:has(select)").last();
  await l.locator("select").nth(0).selectOption({ label: "TEST Champ" });
  await l.locator("select").nth(1).selectOption({ label: "Blé" });
  await l.locator("input").fill("2");
  await page.getByRole("button", { name: "Enregistrer l'assolement" }).click();
  await expect(page.getByRole("button", { name: /^Enregistre/ })).toHaveCount(0);
  const s = p2.locator(".saisie-surface").first();
  await s.fill("1,5");
  await p2.getByRole("button", { name: "Enregistrer l'assolement" }).click();
  await p2.waitForTimeout(2000);
  const reste = (await table("Assolement")).filter((a) => (a.fields["Champ"] as string[] | undefined)?.includes(champ));
  expect(reste, "ligne ajoutée dans l'autre onglet").toHaveLength(1);
});

test("P-12 double clic sur Enregistrer, tous les formulaires : une seule création", async ({ page }) => {
  await ouvrir(page, "/ventes/nouvelle?campagne=2025-2026&culture=ble");
  await page.getByLabel("Quantité nette").fill("10");
  await page.getByLabel("Montant brut").fill("1800");
  await enregistrer(page).dblclick();
  await expect(fait(page)).toBeVisible();
  await ouvrir(page, "/admin?onglet=cultures&campagne=2026-2027");
  await page.locator("#nc").fill("TEST Pois");
  await page.getByRole("button", { name: "Ajouter la culture" }).dblclick();
  await page.waitForTimeout(1500);
  const creations = (await journal()).filter((e) => e.methode === "POST");
  expect(creations.map((e) => e.table)).toEqual(["Ventes", "Cultures"]);
});

test("C-05 après deux achats simultanés : « Modifier » n'ouvre qu'UNE facture, supprimer l'une garde l'autre", async ({ page, context }) => {
  const p2 = await context.newPage();
  for (const [p, n] of [[page, "TEST Un"], [p2, "TEST Deux"]] as const) { await ouvrir(p, "/achats/nouvel?campagne=2026-2027"); await saisirAchat(p, n); }
  await Promise.all([enregistrer(page).click(), enregistrer(p2).click()]);
  await Promise.all([expect(fait(page)).toBeVisible(), expect(fait(p2)).toBeVisible()]);
  const a = await trouver("Achats", "Fournisseur", "TEST Deux");
  await ouvrir(page, `/achats/${a.fields["Clé facture"]}/modifier`);
  await expect(page.getByRole("tab", { name: /^Ligne/ })).toHaveCount(1);
});

test("C-06 même achat modifié dans deux onglets : le 2e enregistrement n'écrase pas le 1er sans prévenir", async ({ page, context }) => {
  await creerStock();
  const p2 = await context.newPage();
  for (const p of [page, p2]) await ouvrir(p, "/achats/2627-T01/modifier");
  await page.getByLabel("Montant produit").fill("300");
  await page.getByLabel("Total de la facture").fill("300");
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  await p2.getByLabel("Fournisseur / libellé").fill("TEST autre");
  await enregistrer(p2).click();
  await expect(bandeau(p2).or(fait(p2)).first()).toBeVisible();
  expect((await trouver("Achats", "Clé facture", "2627-T01")).fields["Montant produit (€)"]).toBe(300);
});

for (const t of ["Usages", "Achats"])
  test(`P-13 suppression d'un achat, panne sur ${t}, recommencer : tout est supprimé, aucun usage orphelin`, async ({ page }) => {
    test.setTimeout(90_000);
    await ouvrir(page, "/achats/nouvel?campagne=2026-2027");
    await saisirAchat(page, "TEST sup");
    await enregistrer(page).click();
    await expect(fait(page)).toBeVisible();
    await ouvrir(page, "/achats?campagne=2026-2027&famille=frais-generaux");
    const supprimer = async () => {
      await page.locator("tr", { hasText: "TEST sup" }).locator("button.dots").first().click();
      await page.getByRole("menuitem", { name: /Supprimer/ }).click();
      await page.getByRole("button", { name: "Oui, supprimer" }).click();
    };
    await fautes([{ method: "DELETE", table: t, fois: 5, mode: "500" }]);
    await supprimer();
    await expect(page.locator(".erreur-suppression, [role=alert]").filter({ hasText: /pas marché|Réessayez|arrêté/ }).first()).toBeVisible({ timeout: 40_000 });
    await fautes([]);
    const oui = page.getByRole("button", { name: "Oui, supprimer" });
    if (await oui.count()) await oui.click();
    else await supprimer();
    await page.waitForTimeout(3000);
    for (const x of ["Achats", "Usages"]) expect((await table(x)).filter((r) => r.id.startsWith("recTEST")), x).toHaveLength(0);
  });
