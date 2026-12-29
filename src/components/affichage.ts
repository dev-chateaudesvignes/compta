/** Textes prêts à afficher, communs aux tableaux (données sérialisables). Pur : ni React ni Airtable. */
import type { Cellule, Texte } from "@/lib/calculs/cellule";
import { afficherNombre } from "@/lib/calculs/livraisons";

/** Texte affiché ; `aVerifier` = en rouge. */
export type Aff = { texte: string; aVerifier: boolean };

export const AVERIF: Aff = { texte: "à vérifier", aVerifier: true };

export const texteAff = (t: Texte, vide = "—"): Aff => (t.aVerifier ? AVERIF : { texte: t.valeur ?? vide, aVerifier: false });

export function nombreAff(c: Cellule, decimales: number, unite = ""): Aff {
  const a = afficherNombre(c, decimales, unite);
  return { texte: a.texte, aVerifier: a.etat === "a-verifier" };
}

/** Couleurs des pastilles (maquettes) ; type ou sorte inconnus en rouge. */
export type Pastille = { fond: string; couleur: string };
export const PASTILLES = {
  intrants: { fond: "#DCFCE7", couleur: "#14532D" },
  travaux: { fond: "#DCE7FD", couleur: "#1E3A8A" },
  fraisGeneraux: { fond: "#FCF0C8", couleur: "#713F12" },
  report: { fond: "#E5E7EB", couleur: "#374151" },
  aVerifier: { fond: "#FDE2E2", couleur: "#A3231B" },
} satisfies Record<string, Pastille>;

/** Libellés accessibles des boutons ⋯ : numérotés s'ils se répètent (ils doivent rester distinguables). */
export function numeroterDoublons<T extends string | null>(libelles: readonly T[]): (string | T)[] {
  const rang = new Map<T, number>();
  return libelles.map((l) => {
    if (l === null || libelles.indexOf(l) === libelles.lastIndexOf(l)) return l;
    const r = (rang.get(l) ?? 0) + 1;
    rang.set(l, r);
    return `${l} — ${r}`;
  });
}

/** Classes CSS présentes ; undefined s'il n'y en a aucune (pas d'attribut `class` vide). */
export const classe = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ") || undefined;
