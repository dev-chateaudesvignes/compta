/** Lecture et contrôles d'une saisie, communs aux formulaires Livraison, Vente, Aide PAC, Achat et Usage. Pur. */
import { dateDansUneCampagne, dateValide, MESSAGE_DATE_HORS_CAMPAGNES, type CampagneDatee } from "@/lib/calculs/dates";
import { lireNombreFr, messagePoint } from "@/lib/calculs/livraisons";

export const MESSAGE_DATE_INVALIDE = "Cette date n'existe pas.";
export const MESSAGE_ILLISIBLE = "Tapez un nombre, par exemple 1 234,56.";

/** Texte tapé, sans espaces autour ; "" si la case est vide. */
export const tape = (s: string | undefined) => (s ?? "").trim();

/** Nombre facultatif : vide → null ; illisible → erreur. */
export function nombreTape(s: string | undefined): { v: number | null; illisible: boolean } {
  const t = tape(s);
  const v = t ? lireNombreFr(t) : null;
  return { v, illisible: t !== "" && v === null };
}

export const messageIllisible = (t: string | undefined) => messagePoint(t) ?? MESSAGE_ILLISIBLE;

export type ContexteDate = {
  /** Une date n'est acceptée que dans une campagne de la base (décision du 15/12/2026)… */
  campagnes?: readonly CampagneDatee[];
  /** … sauf celle déjà enregistrée, si on ne la change pas. */
  dateActuelle?: string;
};

/** Erreur d'une date tapée ; null si elle est vide (à contrôler à part) ou bonne. */
export function erreurDate(date: string, { campagnes, dateActuelle }: ContexteDate): string | null {
  if (!date) return null;
  if (!dateValide(date)) return MESSAGE_DATE_INVALIDE;
  return campagnes && date !== dateActuelle && !dateDansUneCampagne(campagnes, date) ? MESSAGE_DATE_HORS_CAMPAGNES : null;
}

/** Bandeau rouge : nombre de cases à corriger. */
export const bandeauCases = (n: number) =>
  n > 1 ? `${n} cases sont à corriger : voyez les cases en rouge.` : "1 case est à corriger : voyez la case en rouge.";
