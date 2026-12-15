/**
 * Accès DIRECT à la base de test pour les tests d'écriture : relire ce que l'app a écrit, et nettoyer.
 * Refuse de tourner si AIRTABLE_BASE_ID_TEST manque ou vaut la base de travail (CLAUDE.md §7).
 * Les enregistrements créés par les tests portent « TEST-AUTO » (n° de bon) et « [TEST-AUTO] » (observations).
 */
const API = "https://api.airtable.com/v0";

function config() {
  const token = process.env.AIRTABLE_TOKEN;
  const base = process.env.AIRTABLE_BASE_ID_TEST;
  if (!token || !base || base === process.env.AIRTABLE_BASE_ID)
    throw new Error("Base de test absente ou égale à la base de travail : écriture refusée.");
  return { token, base };
}

export type Enr = { id: string; fields: Record<string, unknown> };

async function appel(chemin: string, init: RequestInit = {}): Promise<unknown> {
  const { token, base } = config();
  const res = await fetch(`${API}/${base}/${chemin}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`Airtable ${res.status} ${await res.text()}`);
  return res.json();
}

/** Enregistrements d'une table (noms de champs lisibles) filtrés par une formule. */
export async function lister(table: string, formule: string): Promise<Enr[]> {
  const out: Enr[] = [];
  let offset: string | undefined;
  do {
    const r = (await appel(`${encodeURIComponent(table)}/listRecords`, {
      method: "POST",
      body: JSON.stringify({ filterByFormula: formule, pageSize: 100, ...(offset && { offset }) }),
    })) as { records: Enr[]; offset?: string };
    out.push(...r.records);
    offset = r.offset;
  } while (offset);
  return out;
}

export async function compter(table: string, formule = "TRUE()"): Promise<number> {
  return (await lister(table, formule)).length;
}

/** Supprime les livraisons de test (n° de bon commençant par TEST-AUTO). */
export async function nettoyerLivraisons(): Promise<number> {
  const ids = (await lister("Livraisons", `LEFT({N° BL}, 9)="TEST-AUTO"`)).map((r) => r.id);
  for (let i = 0; i < ids.length; i += 10) {
    const q = ids.slice(i, i + 10).map((id) => `records[]=${id}`).join("&");
    await appel(`Livraisons?${q}`, { method: "DELETE" });
  }
  return ids.length;
}

/**
 * Date qui marque les ventes et aides PAC créées par les tests (aucune vente réelle à cette date ;
 * dans la campagne 2003 / 2004, car une date hors de toute campagne est refusée) :
 * le formulaire Vente n'a pas de champ Note où écrire [TEST-AUTO].
 */
export const DATE_TEST = "2003-07-02";

/** Supprime les ventes de test (date DATE_TEST). */
export async function nettoyerVentes(): Promise<number> {
  const ids = (await lister("Ventes", `IS_SAME({Date}, "${DATE_TEST}", "day")`)).map((r) => r.id);
  for (let i = 0; i < ids.length; i += 10) {
    const q = ids.slice(i, i + 10).map((id) => `records[]=${id}`).join("&");
    await appel(`Ventes?${q}`, { method: "DELETE" });
  }
  return ids.length;
}

export async function supprimer(table: string, ids: readonly string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += 10) {
    const q = ids.slice(i, i + 10).map((id) => `records[]=${id}`).join("&");
    await appel(`${encodeURIComponent(table)}?${q}`, { method: "DELETE" });
  }
}

/**
 * Supprime les achats de test (fournisseur commençant par TEST-AUTO), leurs usages, et les produits / Stock produit
 * de test (nom ou clé commençant par TEST-AUTO).
 */
export async function nettoyerAchats(): Promise<number> {
  const achats = await lister("Achats", `LEFT({Fournisseur}, 9)="TEST-AUTO"`);
  const stocks = await lister("Stock produit", `LEFT({Clé}, 9)="TEST-AUTO"`);
  // Usages des achats de test et sorties de stock des produits de test.
  const usages = [...achats, ...stocks].flatMap((a) => (a.fields["Usages"] as string[] | undefined) ?? []);
  await supprimer("Usages", [...new Set(usages)]);
  await supprimer("Achats", achats.map((a) => a.id));
  await supprimer("Stock produit", stocks.map((r) => r.id));
  await supprimer("Produits", (await lister("Produits", `LEFT({Nom}, 9)="TEST-AUTO"`)).map((r) => r.id));
  return achats.length;
}

/** Crée un enregistrement (noms de champs lisibles, sélections par nom) ; renvoie son ID. */
export async function creer(table: string, fields: Record<string, unknown>): Promise<string> {
  const r = (await appel(encodeURIComponent(table), {
    method: "POST",
    body: JSON.stringify({ records: [{ fields }], typecast: true }),
  })) as { records: Enr[] };
  return r.records[0].id;
}

/** Modifie un enregistrement (noms de champs lisibles). */
export async function modifier(table: string, id: string, fields: Record<string, unknown>): Promise<void> {
  await appel(`${encodeURIComponent(table)}/${id}`, { method: "PATCH", body: JSON.stringify({ fields, typecast: true }) });
}

/**
 * Supprime les enregistrements Admin de test (nom, section ou clé commençant par TEST-AUTO) : lignes d'assolement
 * des champs de test, champs, parcelles, lignes de Synthèse et cultures. Renvoie le nombre d'enregistrements supprimés.
 */
export async function nettoyerAdmin(): Promise<number> {
  const test = (champ: string) => `LEFT({${champ}}, 9)="TEST-AUTO"`;
  const champs = await lister("Champs", test("Nom"));
  const assol = new Set([
    ...champs.flatMap((c) => (c.fields["Assolement"] as string[] | undefined) ?? []),
    ...(await lister("Assolement", test("Clé"))).map((r) => r.id),
  ]);
  const parcelles = await lister("Parcellaire", test("Section"));
  const synthese = await lister("Synthèse", test("Clé"));
  const cultures = await lister("Cultures", test("Nom"));
  await supprimer("Assolement", [...assol]);
  await supprimer("Champs", champs.map((r) => r.id));
  await supprimer("Parcellaire", parcelles.map((r) => r.id));
  await supprimer("Synthèse", synthese.map((r) => r.id));
  await supprimer("Cultures", cultures.map((r) => r.id));
  return assol.size + champs.length + parcelles.length + synthese.length + cultures.length;
}

/**
 * Supprime une campagne créée par les tests et tout ce qu'elle contient (lignes d'achat, Stock produit, Synthèse,
 * assolement, champs). Refusé si elle a des ventes, des livraisons ou des usages : ce ne serait plus un test.
 */
export async function supprimerCampagneDeTest(nom: string): Promise<void> {
  for (const c of await lister("Campagnes", `{Nom}=${JSON.stringify(nom)}`)) {
    const liens = (k: string) => (c.fields[k] as string[] | undefined) ?? [];
    const synthese = (await lister("Synthèse", "TRUE()")).filter((s) => liens("Synthèse").includes(s.id));
    if (synthese.some((s) => ["Ventes", "Livraisons", "Usages"].some((k) => ((s.fields[k] as string[] | undefined) ?? []).length)))
      throw new Error(`La campagne ${nom} contient des saisies : suppression refusée.`);
    for (const t of ["Achats", "Stock produit", "Assolement", "Synthèse", "Champs"]) await supprimer(t, liens(t));
    await supprimer("Campagnes", [c.id]);
  }
}
