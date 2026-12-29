/**
 * Valeurs montrées par l'app, communes à tous les calculs. TypeScript pur : ni React ni Airtable.
 *
 * Données imparfaites : une valeur « à vérifier » donne `{ valeur: null, aVerifier: true }` et rend « à vérifier » ce
 * qui en dépend. Rien ne plante.
 */

/** Un nombre, vide (null) ou « à vérifier » (donnée imparfaite dans Airtable). */
export type Cellule = { valeur: number | null; aVerifier: boolean };
/** Un texte (date, n° de bon, nom de champ) : vide (null) ou « à vérifier ». */
export type Texte = { valeur: string | null; aVerifier: boolean };
/** Enregistrement lu : clés des champs « à vérifier ». */
export type ChampsAVerifier = { aVerifier: readonly { cle: string }[] };

export const vide: Cellule = { valeur: null, aVerifier: false };
export const aVerif: Cellule = { valeur: null, aVerifier: true };
export const val = (valeur: number | null): Cellule => ({ valeur, aVerifier: false });
export const texte = (valeur: string | null | undefined): Texte => ({ valeur: valeur || null, aVerifier: false });
export const texteAVerif: Texte = { valeur: null, aVerifier: true };

/** Couleur d'une culture sans couleur. */
export const COULEUR_INCONNUE = "#6B7280";

export const estAVerifier = (x: ChampsAVerifier, cle: string) => x.aVerifier.some((a) => a.cle === cle);

/** Nombre d'un enregistrement lu : « à vérifier » si le champ l'est, vide s'il manque. */
export function nombre<T extends ChampsAVerifier>(x: T, cle: keyof T & string): Cellule {
  if (estAVerifier(x, cle)) return aVerif;
  const v = x[cle];
  return typeof v === "number" && Number.isFinite(v) ? val(v) : vide;
}

export function somme(cells: readonly Cellule[]): Cellule {
  if (cells.some((c) => c.aVerifier)) return aVerif;
  return val(cells.reduce((a, c) => a + (c.valeur ?? 0), 0));
}

/** Quotient ; vide si l'un des deux est vide ou à 0. */
export function ratio(num: Cellule, den: Cellule): Cellule {
  if (num.aVerifier || den.aVerifier) return aVerif;
  if (!den.valeur || !num.valeur) return vide;
  return val(num.valeur / den.valeur);
}

export const enTonnes = (kg: Cellule): Cellule => (kg.valeur === null ? kg : val(kg.valeur / 1000));

/** « 2026-12-15 » → « 15/12/2026 » (date déjà contrôlée). */
export const jourFr = (iso: string) => iso.split("-").reverse().join("/");

/** Date lue en jj/mm/aaaa ; illisible = « à vérifier ». */
export function dateFr(iso: Texte): Texte {
  if (iso.aVerifier || iso.valeur === null) return iso;
  return /^\d{4}-\d{2}-\d{2}$/.test(iso.valeur) ? texte(jourFr(iso.valeur)) : texteAVerif;
}

/** Valeur commune d'un champ texte de plusieurs enregistrements ; « à vérifier » si elle diffère. */
export function commun<K extends string>(xs: readonly (ChampsAVerifier & { [C in K]?: string })[], cle: K): Texte {
  if (xs.some((x) => estAVerifier(x, cle))) return texteAVerif;
  const valeurs = new Set(xs.map((x) => x[cle] || ""));
  return valeurs.size > 1 ? texteAVerif : texte([...valeurs][0]);
}

/** Ordre des cultures : `Cultures.Ordre` (sans ordre à la fin), puis nom. */
export const parOrdre = (a: { ordre?: number; nom?: string }, b: { ordre?: number; nom?: string }) =>
  (a.ordre ?? 999) - (b.ordre ?? 999) || (a.nom ?? "").localeCompare(b.nom ?? "", "fr");

type LigneDeCulture = { ordre?: number; nomCulture?: string };
/** Même ordre, pour des lignes Synthèse (culture × campagne). */
export const parOrdreDeCulture = (a: LigneDeCulture, b: LigneDeCulture) =>
  parOrdre({ ordre: a.ordre, nom: a.nomCulture }, { ordre: b.ordre, nom: b.nomCulture });

/** Tri par date ; sans date toujours à la fin, dans les deux sens. */
export const parDate = (sens: 1 | -1) => (a: { date: Texte }, b: { date: Texte }) => {
  const [p, q] = [a.date.valeur, b.date.valeur];
  if (p === q) return 0;
  if (p === null) return 1;
  if (q === null) return -1;
  return sens * p.localeCompare(q);
};

/** Rang suivant d'une numérotation « <préfixe><n> » (clé facture, N° de sortie, N° d'aide PAC) : plus grand existant + 1. */
export function rangSuivant(prefixe: string, existants: readonly (string | undefined)[]): number {
  const rangs = existants
    .filter((x): x is string => !!x?.startsWith(prefixe))
    .map((x) => Number(x.slice(prefixe.length)))
    .filter((n) => Number.isInteger(n));
  return Math.max(0, ...rangs) + 1;
}
