/**
 * Mise en forme de l'écran Livraisons (textes déjà prêts pour les composants, données sérialisables).
 * Pur : ni React ni Airtable.
 */
import {
  afficherNombre,
  detailLivraison,
  DECIMALES,
  type Cellule,
  type CultureCalc,
  type LigneLivraison,
  type OngletCulture,
  type Texte,
} from "@/lib/calculs/livraisons";
import { nombreFr } from "@/lib/calculs/format";
import { slugNom, type Aff, type OngletVue } from "@/components/onglets";

export type { Aff, OngletVue };

export type LigneVue = {
  id: string;
  date: Aff;
  bon: Aff;
  /** Date, N° BL, Champ, Poids brut, Impuretés, Poids net, Humidité, Observations (colonnes de la maquette). */
  cellules: Aff[];
  /** Fenêtre « Voir le détail » (sans Date ni N° BL, qui sont dans le titre). */
  detail: (Aff & { libelle: string })[];
};

export const COLONNES = [
  { libelle: "Date", classe: "" },
  { libelle: "N° BL", classe: "" },
  { libelle: "Champ", classe: "" },
  { libelle: "Poids brut (kg)", classe: "" },
  { libelle: "Impuretés (%)", classe: "" },
  { libelle: "Poids net (kg)", classe: "" },
  { libelle: "Humidité (%)", classe: "" },
  { libelle: "Observations", classe: "obs" },
] as const;

/** Clé d'URL de l'onglet « livraisons sans culture » (lien Synthèse vide ou faux). */
export const SLUG_SANS_CULTURE = "a-verifier";

export function texteAff(t: Texte, vide = "—"): Aff {
  if (t.aVerifier) return { texte: "à vérifier", aVerifier: true };
  return { texte: t.valeur ?? vide, aVerifier: false };
}

export function nombreAff(c: Cellule, decimales: number, unite = ""): Aff {
  const a = afficherNombre(c, decimales, unite);
  return { texte: a.texte, aVerifier: a.etat === "a-verifier" };
}

/** « Orge d'hiver » → « orge-d-hiver » (paramètre d'URL lisible). */
export function slugCulture(o: OngletCulture): string {
  return slugNom(o.nom.valeur, o.cultureId);
}

/** « 7 bons · 153,4 t » ; « aucune livraison ». */
export function sousTitre(nbBons: number, livreT: Cellule): string {
  if (nbBons === 0) return "aucune livraison";
  const t = livreT.aVerifier ? "à vérifier" : `${nombreFr(livreT.valeur ?? 0, DECIMALES.ongletT)} t`;
  return `${nbBons} ${nbBons > 1 ? "bons" : "bon"} · ${t}`;
}

/** « Total : 154 880 kg brut · 153 351 kg net » ; vide sans livraison. */
export function totalTexte(nbBons: number, brut: Cellule, net: Cellule): Aff | null {
  if (nbBons === 0) return null;
  if (brut.aVerifier || net.aVerifier) return { texte: "Total : à vérifier", aVerifier: true };
  return {
    texte: `Total : ${nombreFr(brut.valeur ?? 0, 0)} kg brut · ${nombreFr(net.valeur ?? 0, 0)} kg net`,
    aVerifier: false,
  };
}

export function ligneVue(l: LigneLivraison, culture: CultureCalc | undefined): LigneVue {
  const date = texteAff(l.dateFr);
  const bon = texteAff(l.numeroBl);
  return {
    id: l.id,
    date,
    bon,
    cellules: [
      date,
      bon,
      texteAff(l.champ),
      nombreAff(l.poidsBrutKg, 0),
      nombreAff(l.impuretesPct, 1),
      nombreAff(l.poidsNetKg, 0),
      nombreAff(l.humiditePct, 1),
      { texte: l.observations, aVerifier: false },
    ],
    detail: detailLivraison(l.source, culture?.mesuresDeLivraison).map((d) => ({
      libelle: d.libelle,
      texte: d.texte,
      aVerifier: d.aVerifier,
    })),
  };
}

/** Somme de poids ; une valeur « à vérifier » rend la somme « à vérifier ». */
export function sommeCellules(cs: Cellule[]): Cellule {
  if (cs.some((c) => c.aVerifier)) return { valeur: null, aVerifier: true };
  return { valeur: cs.reduce((a, c) => a + (c.valeur ?? 0), 0), aVerifier: false };
}

export const enTonnes = (kg: Cellule): Cellule => (kg.valeur === null ? kg : { valeur: kg.valeur / 1000, aVerifier: false });
