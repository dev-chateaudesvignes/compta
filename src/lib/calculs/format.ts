/** Mise en forme française des nombres de l'app (1 234,56). Pur. */
import type { Cellule, Format } from "./synthese";

const DECIMALES: Record<Format, number> = { eur: 0, ha: 2, t: 3, prix: 2, pct: 1 };

export function nombreFr(x: number, decimales: number): string {
  return x.toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
}

export type Affichage = { texte: string; etat: "vide" | "a-verifier" | "negatif" | "positif" | "normal" };

/** Cellule de la Synthèse : montants à l'euro, « — » pour vide ou zéro, « à vérifier » pour une donnée imparfaite. */
export function afficherCellule(c: Cellule, format: Format, signe = false): Affichage {
  if (c.aVerifier) return { texte: "à vérifier", etat: "a-verifier" };
  const d = DECIMALES[format];
  // Zéro après arrondi = rien à montrer.
  if (c.valeur === null || Number(c.valeur.toFixed(d)) === 0) return { texte: "—", etat: "vide" };
  const texte = nombreFr(c.valeur, d) + (format === "pct" ? " %" : "");
  if (!signe) return { texte, etat: "normal" };
  return { texte, etat: c.valeur < 0 ? "negatif" : "positif" };
}
