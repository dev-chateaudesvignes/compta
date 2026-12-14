/**
 * Mise en forme de l'écran Usages (textes déjà prêts pour les composants, données sérialisables).
 * Pur : ni React ni Airtable. Importé aussi par le composant client (onglet, recherche et tri dans le navigateur).
 */
import { A_VERIFIER } from "@/lib/calculs/achats";
import {
  afficherMontantUsage,
  ONGLET_PAR_DEFAUT,
  TOUS,
  TRIS_USAGES,
  type Cellule,
  type EcranUsages,
  type LigneUsage,
  type TriUsages,
} from "@/lib/calculs/usages";
import { slugNom, type Aff } from "@/components/onglets";

export type { Aff };

/** Clé d'URL d'un onglet : « tous », « intrants », « travaux-agricoles », « frais-generaux », « a-verifier ». */
export const slugOnglet = (cle: string) => (cle === TOUS ? TOUS : slugNom(cle, cle));

/** Paramètres d'URL → onglet (clé) et tri ; valeur inconnue = défaut de la maquette. */
export function lireOnglet(e: EcranUsages, slug: string | undefined): string {
  if (slug === TOUS) return TOUS;
  return e.categories.find((c) => slugOnglet(c.cle) === slug)?.cle ?? ONGLET_PAR_DEFAUT;
}
export const TRI_PAR_DEFAUT: TriUsages = "date-desc";
export const lireTri = (t: string | undefined): TriUsages =>
  TRIS_USAGES.find((x) => x.cle === t)?.cle ?? TRI_PAR_DEFAUT;

/** Cellule de montant : « 1 234,56 », « — » (gris), « à vérifier » (rouge). */
export type MontantVue = { texte: string; vide: boolean; aVerifier: boolean };
export function montantVue(c: Cellule): MontantVue {
  const a = afficherMontantUsage(c);
  return { texte: a.texte, vide: a.etat === "vide", aVerifier: a.etat === "a-verifier" };
}

/** Ligne « Total par culture » : toujours un montant (« 0,00 » comme la maquette, pas « — »). */
export function totalVue(c: Cellule): MontantVue {
  const m = montantVue(c);
  return m.vide ? { texte: "0,00", vide: false, aVerifier: false } : m;
}

/** Pastilles de la colonne Origine (couleurs de la maquette ; sorte inconnue en rouge). */
const PASTILLES: Record<string, { fond: string; texte: string }> = {
  Intrants: { fond: "#DCFCE7", texte: "#14532D" },
  "Travaux agricoles": { fond: "#DCE7FD", texte: "#1E3A8A" },
  "Frais généraux": { fond: "#FCF0C8", texte: "#713F12" },
};
const PASTILLE_AVERIF = { fond: "#FDE2E2", texte: "#A3231B" };

export type MenuUsage =
  /** Saisi avec l'achat : « Modifier l'achat » seul (decisions.md 27/11 : un usage d'achat se modifie depuis l'achat). */
  | "achat"
  /** Sortie de stock : Modifier / Supprimer. */
  | "sortie"
  /** Report stock, ligne à vérifier : pas de menu. */
  | null;

export type LigneVueUsage = {
  id: string;
  date: Aff;
  libelle: Aff;
  sorte: { texte: string; fond: string; couleur: string };
  origine: Aff;
  parCulture: MontantVue[];
  total: MontantVue;
  menu: MenuUsage;
  /** Libellé accessible du bouton ⋯ (complété pour être unique) ; null = pas de menu. */
  libelleActions: string | null;
  /** « Modifier l'achat » ou « Modifier » (sortie) ; null = pas de lien. */
  hrefModifier: string | null;
  /** Sortie à supprimer (N° sortie, sinon ID de l'usage) ; null = pas de Supprimer. */
  sortieASupprimer: string | null;
  /** Question de la confirmation « Supprimer ». */
  questionSuppression: string;
};

const AVERIF: Aff = { texte: A_VERIFIER, aVerifier: true };

function menuDe(l: LigneUsage): MenuUsage {
  if (l.aVerifier) return null;
  if (l.origine === "achat" && l.action.modifier === "achat") return "achat";
  if (l.origine === "sortie") return "sortie";
  return null;
}

function hrefModifier(l: LigneUsage, menu: MenuUsage): string | null {
  if (menu === "achat" && l.cleAchat) return `/achats/${encodeURIComponent(l.cleAchat)}/modifier`;
  if (menu === "sortie" && l.action.modifier === "usage" && l.numeroSortie) return `/usages/${encodeURIComponent(l.numeroSortie)}/modifier`;
  return null;
}

export function lignesVue(lignes: readonly LigneUsage[]): LigneVueUsage[] {
  const vues = lignes.map((l): LigneVueUsage => {
    const date: Aff = l.dateFr.aVerifier ? AVERIF : { texte: l.dateFr.valeur ?? "sans date", aVerifier: false };
    const libelle: Aff = l.libelle.aVerifier ? AVERIF : { texte: l.libelle.valeur ?? "—", aVerifier: false };
    const p = PASTILLES[l.sorte];
    const total = montantVue(l.totalEur);
    const menu = menuDe(l);
    const quand = date.aVerifier ? "date à vérifier" : l.dateFr.valeur ? `du ${l.dateFr.valeur}` : "sans date";
    return {
      id: l.cle,
      date,
      libelle,
      sorte: p ? { texte: l.sorte, fond: p.fond, couleur: p.texte } : { texte: A_VERIFIER, fond: PASTILLE_AVERIF.fond, couleur: PASTILLE_AVERIF.texte },
      origine: { texte: l.origineTexte, aVerifier: l.origine === "inconnue" },
      parCulture: l.parCulture.map(montantVue),
      total,
      menu,
      libelleActions: menu ? `Actions pour l'usage ${libelle.texte} ${quand} (${total.texte} €)` : null,
      hrefModifier: hrefModifier(l, menu),
      sortieASupprimer: menu === "sortie" && l.action.supprimer ? (l.numeroSortie ?? l.usages[0] ?? null) : null,
      questionSuppression: l.action.messageSuppression,
    };
  });
  // Deux lignes au même libellé, même date et même total : numérotées pour rester distinguables.
  const vus = new Map<string, number>();
  const doublons = new Set(
    vues.flatMap((v) => {
      if (!v.libelleActions) return [];
      const n = (vus.get(v.libelleActions) ?? 0) + 1;
      vus.set(v.libelleActions, n);
      return n === 2 ? [v.libelleActions] : [];
    }),
  );
  const rang = new Map<string, number>();
  return vues.map((v) => {
    if (!v.libelleActions || !doublons.has(v.libelleActions)) return v;
    const n = (rang.get(v.libelleActions) ?? 0) + 1;
    rang.set(v.libelleActions, n);
    return { ...v, libelleActions: `${v.libelleActions} — ${n}` };
  });
}

/** Message quand la liste est vide ; adapté à « Tous » et à la recherche. */
export function messageVide(onglet: string, recherche: string): string {
  if (recherche.trim()) return "Aucun usage ne correspond à la recherche.";
  return onglet === TOUS ? "Aucun usage sur la campagne." : "Aucun usage de cette sorte sur la campagne.";
}

/** Anomalies de la campagne à montrer en rouge (base modifiée à la main) ; vide attendu. */
export function alertesEcran(e: EcranUsages): string[] {
  const alertes: string[] = [];
  const eur = (x: number) => `${x.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  for (const ec of e.ecartsSynthese)
    alertes.push(`${ec.culture}, ${ec.sorte} : ${eur(ec.usagesEur)} ici, ${eur(ec.syntheseEur)} dans la Synthèse — à vérifier`);
  return alertes;
}
