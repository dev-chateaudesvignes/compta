import type { Page } from "@playwright/test";
import { aLaMain, bandeau, creerStock, enregistrer, expect, fait, ouvrir, PRODUIT, saisirAchat, saisirUsage, table, test, trouver, usagesDuStock } from "./outils";

// L'utilisateur se trompe : chiffres et dates impossibles, retours en arrière, changements d'avis.

const LIVRAISON = "/livraisons/nouvelle?campagne=2025-2026&culture=ble";
const VENTE = "/ventes/nouvelle?campagne=2025-2026&culture=ble";
const refuse = async (page: Parameters<typeof bandeau>[0]) => {
  await expect(bandeau(page).or(fait(page)).first()).toBeVisible();
  await expect(fait(page), "accepté et enregistré").toHaveCount(0);
};

test("S-01 sortie de stock au prorata : aucune part négative, jamais bloquée sans raison (4 cultures, surfaces 33,5/33,5/32,6/0,4)", async ({ page }) => {
  await creerStock();
  const c = await trouver("Campagnes", "Nom", "2026 / 2027");
  const lignes = (await table("Assolement")).filter((a) => (a.fields["Campagne"] as string[]).includes(c.id));
  const ordre = ["Blé", "Orge d'hiver", "Colza", "Maïs"], ha = [33.5, 33.5, 32.6, 0.4];
  const vues = new Set<string>();
  for (const a of lignes) {
    const s = (await table("Synthèse")).find((x) => x.id === (a.fields["Synthèse"] as string[])[0])!;
    const nom = (s.fields["Nom culture"] as string[])[0], i = ordre.indexOf(nom);
    if (i >= 0) { await aLaMain("Assolement", { "Surface (ha)": vues.has(nom) ? 0 : ha[i] }, a.id); vues.add(nom); }
  }
  await ouvrir(page, "/usages/nouvel?campagne=2026-2027");
  await saisirUsage(page, "40", ordre);
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
});

test("S-02 sortie de 0,0004 kg : refusée, ou vraiment écrite", async ({ page }) => {
  const { stock } = await creerStock();
  await ouvrir(page, "/usages/nouvel?campagne=2026-2027");
  await saisirUsage(page, "0,0004");
  await enregistrer(page).click();
  await expect(bandeau(page).or(fait(page)).first()).toBeVisible();
  if (await fait(page).count()) expect(await usagesDuStock(stock)).not.toHaveLength(0);
});

test("S-03 usage daté hors de toute campagne de la base (2999) : refusé", async ({ page }) => {
  await creerStock();
  await ouvrir(page, "/usages/nouvel?campagne=2026-2027");
  await saisirUsage(page, "10", ["Blé"], "2999-01-01");
  await enregistrer(page).click();
  await refuse(page);
});

for (const [date, ok] of [["2999-01-01", false], ["2001-01-02", false], ["2026-10-15", true]] as const)
  test(`S-04 livraison 2025 / 2026 datée du ${date} : ${ok ? "acceptée sans question (récolte d'automne)" : "refusée (hors de toute campagne)"}`, async ({ page }) => {
    await ouvrir(page, LIVRAISON);
    await page.getByLabel("Date").fill(date);
    await page.getByLabel("N° BL").fill("TEST-4");
    await page.getByLabel("Poids brut").fill("1000");
    await enregistrer(page).click();
    if (ok) await expect(fait(page)).toBeVisible();
    else await refuse(page);
  });

test("S-05 livraison : poids net plus grand que le poids brut refusé", async ({ page }) => {
  await ouvrir(page, LIVRAISON);
  await page.getByLabel("N° BL").fill("TEST-5");
  await page.getByLabel("Poids brut").fill("1000");
  await page.getByLabel(/^Poids net/).first().fill("5000");
  await enregistrer(page).click();
  await refuse(page);
});

for (const t of ["1.234", "12.5", "1.234,56"])
  test(`S-06 « ${t} » : un point est refusé, rien n'est écrit (décision du 15/12/2026)`, async ({ page }) => {
    await ouvrir(page, VENTE);
    await page.getByLabel("Quantité nette").fill("10");
    await page.getByLabel("Montant brut").fill(t);
    await enregistrer(page).click();
    await refuse(page);
    expect((await table("Ventes")).filter((x) => x.id.startsWith("recTEST"))).toHaveLength(0);
  });

for (const t of ["12 500 €", "1 234,50 ", "1234,56", "−5"])
  test(`S-07 montant tapé ou collé « ${t} » : compris`, async ({ page }) => {
    await ouvrir(page, VENTE);
    await page.getByLabel("Quantité nette").fill("10");
    await page.getByLabel("Montant brut").fill(t);
    await enregistrer(page).click();
    await expect(fait(page)).toBeVisible();
  });

test("S-08 vente : taxes plus grandes que le montant refusées, message clair ; ajustement négatif accepté", async ({ page }) => {
  await ouvrir(page, VENTE);
  await page.getByLabel("Quantité nette").fill("10");
  await page.getByLabel("Montant brut").fill("-100");
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  await ouvrir(page, VENTE);
  await page.getByLabel("Quantité nette").fill("10");
  await page.getByLabel("Montant brut").fill("100");
  await page.getByLabel(/^Taxes/).fill("500");
  await enregistrer(page).click();
  await refuse(page);
  await expect(page.locator("body")).toContainText(/taxes.*(plus grandes|dépassent|supérieures)/i);
});

test("S-09 aide PAC de 0,001 € : refusée, pas « enregistrée » à vide", async ({ page }) => {
  const avant = (await table("Ventes")).length;
  await ouvrir(page, "/ventes/aide-pac/nouvelle?campagne=2026-2027");
  await page.getByLabel("Montant de l'aide").fill("0,001");
  await enregistrer(page).click();
  await expect(bandeau(page).or(fait(page)).first()).toBeVisible();
  if (await fait(page).count()) expect((await table("Ventes")).length).toBeGreaterThan(avant);
});

test("S-10 achat de 0,02 € au prorata : aucune culture en négatif", async ({ page }) => {
  await ouvrir(page, "/achats/nouvel?campagne=2026-2027");
  await saisirAchat(page, "TEST petit", "0,02");
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  const u = (await table("Usages")).filter((x) => x.id.startsWith("recTEST")).map((x) => x.fields["Montant (€)"] as number);
  expect(u.every((x) => x > 0), JSON.stringify(u)).toBe(true);
});

test("S-11 achat réparti 200 / −100 : part négative refusée (comme pour un usage)", async ({ page }) => {
  await ouvrir(page, "/achats/nouvel?campagne=2026-2027");
  await saisirAchat(page, "TEST neg", "100");
  for (const c of ["Colza", "Maïs", "Jachère"]) await page.locator(".coche-culture").filter({ hasText: c }).click();
  await page.getByLabel("Part Blé").fill("200");
  await page.getByLabel("Part Orge d'hiver").fill("-100");
  await enregistrer(page).click();
  await refuse(page);
});

test("S-12 parcelle « ZC22 » alors que « ZC 22 » existe : refusée", async ({ page }) => {
  expect(await trouver("Parcellaire", "Section", "ZC 22")).toBeTruthy();
  await ouvrir(page, "/admin/parcelles/nouvelle?campagne=2026-2027");
  await page.locator("#p-lieu").selectOption({ index: 1 });
  await page.locator("#p-commune").selectOption({ index: 1 });
  await page.locator("#p-section").fill("ZC22");
  await page.locator("#p-pac").fill("1");
  await enregistrer(page).click();
  await refuse(page);
});

test("S-13 deux nouveaux produits « Engrais été » / « Engrais ete » sur la même facture : un seul produit créé", async ({ page }) => {
  await ouvrir(page, "/achats/nouvel?campagne=2026-2027");
  await page.getByLabel("Fournisseur / libellé").fill("TEST produits");
  for (const [i, n] of ["TEST été", "TEST ete"].entries()) {
    if (i) await page.getByRole("button", { name: "+ Ajouter une ligne" }).click();
    await page.getByRole("button", { name: "Produit" }).click();
    await page.getByRole("button", { name: "+ Nouveau produit" }).click();
    await page.getByLabel("Nom du nouveau produit").fill(n);
    await page.getByRole("button", { name: "Créer le produit" }).click();
    await page.getByLabel(/^Quantité/).fill("10");
    await page.getByLabel("Montant produit").fill("50");
  }
  await page.getByLabel("Total de la facture").fill("100");
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  expect((await table("Produits")).filter((p) => /^TEST [ée]t[ée]$/.test(String(p.fields["Nom"])))).toHaveLength(1);
});

test("S-14 assolement : changer la culture d'une ligne qui a des livraisons est refusé (comme le retrait)", async ({ page }) => {
  const c = await trouver("Campagnes", "Nom", "2025 / 2026");
  const a = (await table("Assolement")).find((x) => (x.fields["Campagne"] as string[]).includes(c.id) && (x.fields["Livraisons"] as string[] | undefined)?.length)!;
  const champ = (await table("Champs")).find((x) => x.id === (a.fields["Champ"] as string[])[0])!.fields["Nom"] as string;
  const s = (await table("Synthèse")).find((x) => x.id === (a.fields["Synthèse"] as string[])[0])!;
  const avant = (s.fields["Nom culture"] as string[])[0];
  await ouvrir(page, "/admin?campagne=2025-2026&onglet=assolement");
  const ligne = page.locator(".tableau-assolement tbody tr:has(select)").filter({ has: page.locator("select option:checked", { hasText: champ }) }).filter({ has: page.locator("select option:checked", { hasText: avant }) }).first();
  const cible = avant === "Soja" ? "Colza" : "Soja";
  const sel = ligne.locator("select").nth(1);
  if (await sel.isDisabled()) return;
  await sel.selectOption({ label: cible });
  await page.getByRole("button", { name: "Enregistrer l'assolement" }).click();
  await page.waitForTimeout(2500);
  const apres = (await table("Assolement")).find((x) => x.id === a.id)!;
  expect(apres.fields["Synthèse"], `${a.fields["Clé"]} → ${apres.fields["Clé"]}`).toEqual(a.fields["Synthèse"]);
});

test("S-15 assolement modifié non enregistré : ajouter une culture ne l'efface pas en silence", async ({ page }) => {
  await ouvrir(page, "/admin?campagne=2026-2027&onglet=assolement");
  const s = page.locator(".saisie-surface").first();
  await s.fill("1,11");
  await page.getByRole("tab", { name: "Cultures", exact: true }).click();
  await page.locator("#nc").fill("TEST Pois");
  await page.getByRole("button", { name: "Ajouter la culture" }).click();
  await page.waitForTimeout(2500);
  await page.getByRole("tab", { name: "Assolement", exact: true }).click();
  await expect(page.locator(".saisie-surface").first()).toHaveValue("1,11");
});

test("S-16 formulaire à moitié rempli, clic sur un menu : prévenu, ou saisie retrouvée en revenant", async ({ page }) => {
  let question = false;
  page.on("dialog", (d) => { question = true; void d.dismiss(); });
  await ouvrir(page, LIVRAISON);
  await page.getByLabel("N° BL").fill("TEST-16");
  await page.getByRole("link", { name: "Achats", exact: true }).click();
  await page.waitForTimeout(2500);
  if (question || (await page.locator("[role=alertdialog]:visible").count())) return;
  await page.goBack();
  await page.waitForTimeout(2500);
  await expect(page.locator("input:visible").nth(1)).toBeVisible();
  expect(await page.locator("input:visible").evaluateAll((l) => l.map((i) => (i as HTMLInputElement).value))).toContain("TEST-16");
});

/** Après « enregistré », revenir par le menu puis rouvrir « + Nouveau… » sans recharger la page. */
const REOUVRIR = [
  { nom: "livraison", liste: "/livraisons?campagne=2025-2026&culture=ble", menu: "Livraisons", lien: /Nouvelle livraison/, remplir: async (p: Page) => { await p.getByLabel("N° BL").fill("TEST-24"); await p.getByLabel("Poids brut").fill("1000"); } },
  { nom: "vente", liste: "/ventes?campagne=2025-2026&culture=ble", menu: "Ventes", lien: /Nouvelle vente/, remplir: async (p: Page) => { await p.getByLabel("Quantité nette").fill("10"); await p.getByLabel("Montant brut").fill("100"); } },
  { nom: "achat", liste: "/achats?campagne=2026-2027", menu: "Achats", lien: /Nouvel achat/, remplir: (p: Page) => saisirAchat(p, "TEST s") },
  { nom: "usage", liste: "/usages?campagne=2026-2027", menu: "Usages", lien: /Nouvel usage/, remplir: (p: Page) => saisirUsage(p, "10") },
];
for (const f of REOUVRIR)
  test(`S-24 ${f.nom} : après l'enregistrement, « + Nouveau » rouvre un formulaire vide, pas l'ancien écran`, async ({ page }) => {
    await creerStock();
    await ouvrir(page, f.liste);
    const plus = page.getByRole("link", { name: f.lien }).locator("visible=true").first();
    await plus.click();
    await enregistrer(page).locator("visible=true").waitFor();
    await f.remplir(page);
    await enregistrer(page).locator("visible=true").click();
    await expect(fait(page)).toBeVisible();
    await page.getByRole("link", { name: f.menu, exact: true }).click();
    await plus.click();
    await page.waitForTimeout(2500);
    expect(page.url()).toMatch(/nouve/);
    await expect(page.locator(".fait:visible")).toHaveCount(0);
  });

test("S-26 livraison modifiée, puis « Modifier » à nouveau : le formulaire revient", async ({ page }) => {
  await ouvrir(page, "/livraisons?campagne=2025-2026&culture=ble");
  const modifier = async () => {
    // Au retour, le menu « ⋯ » peut être resté ouvert (même cause que S-24).
    if (!(await page.locator("[role=menu]:visible").count())) await page.locator("button.dots:visible").first().click();
    await page.getByRole("menuitem", { name: "Modifier" }).locator("visible=true").click();
    await page.waitForTimeout(2500);
  };
  await modifier();
  await page.getByLabel("Observations").locator("visible=true").fill("TEST");
  await enregistrer(page).locator("visible=true").click();
  await page.waitForTimeout(3000);
  await page.getByRole("link", { name: "Livraisons", exact: true }).click();
  await page.waitForTimeout(2000);
  await modifier();
  await expect(page.locator(".fait:visible")).toHaveCount(0);
  await expect(page.getByLabel("Observations").locator("visible=true")).toHaveValue("TEST");
});

test("S-25 calibrage : poids calibré plus grand que le poids net refusé (orgettes négatives)", async ({ page }) => {
  await ouvrir(page, "/livraisons/nouvelle?campagne=2025-2026&culture=orge-d-hiver");
  if (!(await page.getByLabel(/Poids calibré/).count())) test.skip(true, "pas de calibrage pour cette culture");
  await page.getByLabel("N° BL").fill("TEST-25");
  await page.getByLabel("Poids brut").fill("1000");
  await page.getByLabel(/Poids calibré/).fill("1200");
  await enregistrer(page).click();
  await refuse(page);
});

test("S-17 page Modifier : choisir une autre campagne fait quelque chose (ou n'est pas proposé)", async ({ page }) => {
  const a = (await table("Achats")).find((x) => String(x.fields["Clé facture"]).startsWith("2526-0"))!;
  await ouvrir(page, `/achats/${a.fields["Clé facture"]}/modifier`);
  const bouton = page.locator(".bouton-campagne");
  if (!(await bouton.count())) return;
  await bouton.click();
  await page.getByRole("option", { name: "2023 / 2024" }).click();
  await page.waitForTimeout(2000);
  expect(page.url().includes("/modifier") && (await page.locator("h1").innerText()).startsWith("Modifier"), `resté sur ${page.url()}`).toBe(false);
});

test("S-18 achat daté d'une autre campagne : question avant d'écrire, les deux campagnes citées", async ({ page }) => {
  await ouvrir(page, "/achats/nouvel?campagne=2025-2026");
  await saisirAchat(page, "TEST hors campagne");
  await page.getByLabel("Date").fill("2019-03-15");
  await enregistrer(page).click();
  const question = page.getByRole("alertdialog").or(page.getByRole("dialog"));
  await expect(question).toBeVisible();
  await expect(question).toContainText("2025 / 2026");
  await expect(question).toContainText("2018 / 2019");
  expect((await table("Achats")).filter((x) => x.id.startsWith("recTEST"))).toHaveLength(0);
});

/** Campagne logique à la date du jour (décision du 15/12/2026) : récolte (année) attendue par formulaire. */
const recolteLogique = { date: (a: number, m: number) => (m >= 7 ? a + 1 : a), livraison: (a: number) => a, vente: (a: number, m: number) => (m >= 5 ? a : a - 1) };
for (const [nom, url, regle] of [["achat", "/achats/nouvel", "date"], ["usage", "/usages/nouvel", "date"], ["livraison", "/livraisons/nouvelle", "livraison"], ["vente", "/ventes/nouvelle", "vente"], ["aide PAC", "/ventes/aide-pac/nouvelle", "vente"]] as const)
  test(`S-19 ${nom} sans campagne choisie : la campagne logique à la date du jour est proposée`, async ({ page }) => {
    const j = new Date();
    const recolte = recolteLogique[regle](j.getFullYear(), j.getMonth() + 1);
    await ouvrir(page, url);
    await expect(page.locator("body")).toContainText(`Campagne ${recolte - 1} / ${recolte}`);
  });

test("S-20 N° de bon : enregistré en majuscules, même bon en minuscules refusé ; guillemet et antislash acceptés", async ({ page }) => {
  for (const [n, ok] of [["tEst a1", true], ["test A1", false], ['T"\\1', true]] as const) {
    await ouvrir(page, LIVRAISON);
    await page.getByLabel("N° BL").fill(n);
    await page.getByLabel("Poids brut").fill("1000");
    await enregistrer(page).click();
    await expect(bandeau(page).or(fait(page)).first()).toBeVisible();
    expect(await fait(page).count(), n).toBe(ok ? 1 : 0);
  }
  expect((await table("Livraisons")).filter((x) => x.id.startsWith("recTEST")).map((x) => x.fields["N° BL"])).toContain("TEST A1");
});

test("S-21 sortie historique sans N° : la modifier sur 2 cultures garde UNE sortie", async ({ page }) => {
  const { stock, produit } = await creerStock();
  const s = await trouver("Synthèse", "Clé", "Blé-2027");
  const id = await aLaMain("Usages", { "Stock produit": [stock], Synthèse: [s.id], Quantité: 10, "Montant (€)": 20, Date: "2026-10-01", Sorte: "Intrants", Famille: "Engrais", Mode: "Saisi" });
  void produit;
  await ouvrir(page, "/usages?campagne=2026-2027");
  await ouvrir(page, `/usages/${id}/modifier`);
  await page.locator(".coche-culture").filter({ hasText: "Colza" }).click();
  for (const i of await page.locator(".part-culture input, input[aria-label^='Part']").all()) if (await i.isEditable()) await i.fill("50");
  await enregistrer(page).click();
  await expect(fait(page)).toBeVisible();
  const u = await usagesDuStock(stock);
  expect(u).toHaveLength(2);
  expect(new Set(u.map((x) => x.fields["N° sortie"] ?? x.id)).size, `N° ${JSON.stringify(u.map((x) => x.fields["N° sortie"]))}`).toBe(1);
  expect(u.every((x) => /^S-2027-\d{4}$/.test(String(x.fields["N° sortie"]))), "N° de sortie donné").toBe(true);
});

test("S-22 dernière ligne d'assolement d'une culture retirée : la Synthèse n'affiche pas une colonne à 0 ha", async ({ page }) => {
  const c = await trouver("Campagnes", "Nom", "2026 / 2027");
  await ouvrir(page, "/?campagne=2026-2027");
  const avant = await page.locator("thead").first().innerText();
  const champ = await aLaMain("Champs", { Nom: "TEST Champ", Campagne: [c.id], "Surface PAC (ha)": 2 });
  void champ;
  await ouvrir(page, "/admin?campagne=2026-2027&onglet=assolement");
  const enr = page.getByRole("button", { name: "Enregistrer l'assolement" });
  await page.getByRole("button", { name: "+ Ajouter une ligne" }).click();
  const l = page.locator(".tableau-assolement tbody tr:has(select)").last();
  await l.locator("select").nth(0).selectOption({ label: "TEST Champ" });
  await l.locator("select").nth(1).selectOption({ label: "Soja" });
  await l.locator("input").fill("2");
  await enr.click();
  await expect(page.getByRole("button", { name: /^Enregistre/ })).toHaveCount(0);
  await page.waitForTimeout(4000); // laisser la page se rafraîchir (sinon le retrait est perdu, voir S-15)
  const l2 = page.locator(".tableau-assolement tbody tr:has(select)").filter({ has: page.locator("select option:checked", { hasText: "TEST Champ" }) });
  await l2.getByRole("button", { name: "Retirer" }).click();
  await page.getByRole("button", { name: "Oui, supprimer" }).click();
  await page.waitForTimeout(1500);
  if (await enr.count()) await enr.click();
  await page.waitForTimeout(3000);
  expect((await table("Assolement")).some((a) => String(a.fields["Clé"]).startsWith("TEST Champ"))).toBe(false);
  await ouvrir(page, "/?campagne=2026-2027");
  expect(await page.locator("thead").first().innerText()).toBe(avant);
});

test("S-23 achat d'un produit : changer la famille ne laisse pas l'ancien produit ni un stock faux", async ({ page }) => {
  await creerStock();
  await ouvrir(page, "/achats/2627-T01/modifier");
  const options = await page.getByLabel("Famille").locator("option").allInnerTexts();
  const famille = options.find((o) => /ongicide/.test(o))!;
  await page.getByLabel("Famille").selectOption({ label: famille });
  await enregistrer(page).click();
  await expect(bandeau(page).or(fait(page)).first()).toBeVisible();
  if (!(await fait(page).count())) return;
  const a = await trouver("Achats", "Clé facture", "2627-T01");
  expect(a.fields["Stock produit"], `${PRODUIT} rangé en ${a.fields["Famille"]}, lien stock`).toBeTruthy();
});
