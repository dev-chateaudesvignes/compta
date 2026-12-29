/**
 * Mise en forme de l'écran Achats (textes déjà prêts pour les composants, données sérialisables).
 * Pur : ni React ni Airtable. Importé aussi par le composant client (filtre, recherche et tri dans le navigateur).
 */
import {
  A_VERIFIER,
  FILTRE_PAR_DEFAUT,
  TOUS,
  TRIS,
  type EcranAchats,
  type GroupeAchats,
  type LigneListe,
  type Tri,
} from "@/lib/calculs/achats";
import type { Cellule } from "@/lib/calculs/cellule";
import { afficherNombre } from "@/lib/calculs/livraisons";
import type { TableauStock } from "@/lib/calculs/stock";
import { AVERIF, nombreAff, PASTILLES, texteAff, type Aff, type Pastille } from "@/components/affichage";
import { slugNom } from "@/components/onglets";

const EUR = 2;

/** Montant « 1 234,56 » (sans unité, comme la maquette) ; vide = « — ». */
export const montantAff = (c: Cellule): Aff => nombreAff(c, EUR);

// ---------- Filtres (colonne de gauche) ----------

export type FiltreVue = { cle: string; libelle: string; total: Aff; aVerifier: boolean };

/** Clé d'URL d'un groupe : « engrais », « composts-fientes », « travaux », « hors-culture », « tous », « a-verifier ». */
export const slugFiltre = (cle: string) => (cle === TOUS ? TOUS : slugNom(cle, cle));

const filtreVue = (g: GroupeAchats): FiltreVue => ({
  cle: g.cle,
  libelle: g.libelle,
  total: montantAff(g.totalEur),
  aVerifier: g.cle === A_VERIFIER,
});

export type FiltresVue = { tous: FiltreVue; intrants: FiltreVue[]; autres: FiltreVue[] };

export function filtresVue(e: EcranAchats): FiltresVue {
  return {
    tous: filtreVue(e.tous),
    intrants: e.intrants.map(filtreVue),
    autres: [...e.autres, ...(e.aVerifier ? [e.aVerifier] : [])].map(filtreVue),
  };
}

// ---------- Onglets Factures / Stock (familles d'intrants) ----------

export type Onglet = "factures" | "stock";

/** Paramètre d'URL `vue` → onglet ; valeur inconnue = Factures. */
export const lireOnglet = (v: string | undefined): Onglet => (v === "stock" ? "stock" : "factures");

export const texteNombreProduits = (n: number) => `${n} produit${n > 1 ? "s" : ""}`;

/** Paramètres d'URL → filtre (clé de groupe) et tri ; valeur inconnue = défaut de la maquette. */
export function lireFiltre(e: EcranAchats, slug: string | undefined): string {
  if (slug === TOUS) return TOUS;
  const groupes = [...e.intrants, ...e.autres, ...(e.aVerifier ? [e.aVerifier] : [])];
  return groupes.find((g) => slugFiltre(g.cle) === slug)?.cle ?? FILTRE_PAR_DEFAUT;
}
export const TRI_PAR_DEFAUT: Tri = "date-desc";
export const lireTri = (t: string | undefined): Tri => TRIS.find((x) => x.cle === t)?.cle ?? TRI_PAR_DEFAUT;

/** Le détail des lignes (`source`) ne sert pas à l'écran : retiré avant l'envoi au navigateur. */
export function allegerEcran(e: EcranAchats): EcranAchats {
  return {
    ...e,
    factures: e.factures.map((f) => ({
      ...f,
      lignes: f.lignes.map((l) => ({ ...l, source: { id: l.id, aVerifier: [] } })),
    })),
  };
}

// ---------- Tableau des factures ----------

/** Pastilles de la colonne Contenu (couleurs de la maquette ; Report stock en gris, type inconnu en rouge). */
const PASTILLE_DU_TYPE: Record<string, Pastille> = {
  Intrants: PASTILLES.intrants,
  Travaux: PASTILLES.travaux,
  "Frais généraux": PASTILLES.fraisGeneraux,
  "Report stock": PASTILLES.report,
};

export type PastilleVue = Pastille & { texte: string };

export type LigneVueAchat = {
  id: string;
  date: Aff;
  libelle: Aff;
  pastilles: PastilleVue[];
  /** « 3 lignes : a · b · c … » ; vide pour une facture d'une ligne. */
  contenu: string;
  /** Anomalies à montrer en rouge sous le contenu (reste à répartir, total imprimé différent…). */
  alertes: string[];
  /** Colonne « Dont <famille> (€) » ; null pour « Tous les achats ». */
  dont: Aff | null;
  total: Aff;
  /** Libellé accessible du bouton ⋯ ; null = pas de menu (report de stock : ni modifiable ni supprimable ici). */
  libelleActions: string | null;
  /** Lien « Modifier » (formulaire Modifier l'achat). */
  hrefModifier: string;
  /** Question de la confirmation « Supprimer ». */
  questionSuppression: string;
};

const enEuros = (c: Cellule) => `${afficherNombre(c, EUR).texte} €`;

export function ligneVue({ facture: f, dontEur }: LigneListe, avecDont: boolean): LigneVueAchat {
  const date = texteAff(f.dateFr, "sans date");
  const libelle = texteAff(f.libelle);
  const total = montantAff(f.totalEur);

  const alertes: string[] = [];
  for (const l of f.lignes) {
    if (!l.resteAnormal) continue;
    const nom = f.lignes.length > 1 ? ` (${l.libelle.valeur ?? A_VERIFIER})` : "";
    alertes.push(
      l.resteARepartirEur.aVerifier
        ? `Reste à répartir${nom} : à vérifier`
        : `Reste à répartir${nom} : ${enEuros(l.resteARepartirEur)} — à vérifier`,
    );
  }
  if (f.ecartTotalEur.aVerifier && !f.totalEur.aVerifier) alertes.push("Total de la facture : à vérifier");
  else if ((f.ecartTotalEur.valeur ?? 0) !== 0)
    alertes.push(`Total de la facture : ${enEuros(f.totalImprimeEur)} — à vérifier`);
  if (f.lignes.some((l) => l.montantEur.aVerifier)) alertes.push("Montant d'une ligne : à vérifier");

  const quand = date.aVerifier ? "date à vérifier" : f.dateFr.valeur ? `du ${f.dateFr.valeur}` : "sans date";
  return {
    id: f.cle,
    date,
    libelle,
    pastilles: f.types.map((t) => (PASTILLE_DU_TYPE[t] ? { texte: t, ...PASTILLE_DU_TYPE[t] } : { texte: AVERIF.texte, ...PASTILLES.aVerifier })),
    contenu: f.contenu,
    alertes,
    dont: avecDont ? montantAff(dontEur) : null,
    total,
    libelleActions: f.estReport ? null : `Actions pour l'achat ${libelle.texte} ${quand} (${total.texte} €)`,
    hrefModifier: `/achats/${encodeURIComponent(f.cle)}/modifier`,
    questionSuppression: `Supprimer l'achat « ${libelle.texte} » ${quand} (${total.texte} €)${f.lignes.length > 1 ? `, ses ${f.lignes.length} lignes` : ""} et sa répartition par culture ?`,
  };
}

/** Message quand la liste est vide (maquette : « pour cette famille ») ; adapté à « Tous » et à la recherche. */
export function messageVide(filtre: string, recherche: string): string {
  if (recherche.trim()) return "Aucun achat ne correspond à la recherche.";
  return filtre === TOUS ? "Aucun achat sur la campagne." : "Aucun achat pour cette famille sur la campagne.";
}

// ---------- Tableau de stock ----------

export type LigneVueStock = { id: string; produit: Aff; date: Aff; achete: Aff; enStock: Aff };
export type StockVue = {
  /** En-tête de la dernière colonne : « En stock au 30 juin » (campagne close) ou « Disponible » (en cours). */
  colonne: string;
  lignes: LigneVueStock[];
  /** Ligne unique quand rien n'est en stock (maquette). */
  rien: string;
};

const quantite = (c: Cellule, eur: Cellule, unite: string): Aff => {
  if (c.aVerifier) return AVERIF;
  if (c.valeur === null) return eur.valeur ? { texte: `${afficherNombre(eur, EUR).texte} €`, aVerifier: false } : { texte: "—", aVerifier: false };
  const t = c.valeur.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  return { texte: unite ? `${t} ${unite}` : t, aVerifier: false };
};

export function stockVue(t: TableauStock): StockVue {
  const close = t.mode === "30/06";
  return {
    colonne: close ? "En stock au 30 juin" : "Disponible",
    rien: close ? "Rien en stock au 30 juin" : "Rien en stock",
    lignes: t.lignes.map((l) => ({
      id: l.stockProduitId,
      produit: texteAff(l.produit),
      date: texteAff(l.dateAchat),
      achete: montantAff(l.acheteEur),
      enStock: quantite(l.enStockQte, l.enStockEur, l.unite),
    })),
  };
}
