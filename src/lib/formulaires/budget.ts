/** Contrôle d'un budget prévisionnel : seules les cases modifiées sont envoyées ; une case vidée redevient grise. Pur. */
import { z } from "zod";
import { CASE_TSA, cleCase, POSTE_PRIX, POSTE_RENDEMENT, POSTE_TSA, POSTES, type Poste } from "@/lib/calculs/budget";
import { lireNombreFr, messagePoint } from "@/lib/calculs/livraisons";

export const saisieBudgetSchema = z.strictObject({
  nom: z.string().max(200),
  /** Case (cleCase) → texte tapé. */
  cases: z.record(z.string().max(80), z.string().max(40)),
});
export type SaisieBudget = z.infer<typeof saisieBudgetSchema>;

/** `valeur: null` = case vidée. */
export type CaseEcrite = { cle: string; syntheseId: string | null; poste: Poste; valeur: number | null };
export type BudgetEcrit = { nom: string; cases: CaseEcrite[] };
export type ErreursBudget = { nom?: string; cases?: Record<string, string> };

function erreurCase(texte: string, poste: Poste): string | null {
  const n = lireNombreFr(texte);
  if (n === null) return messagePoint(texte) ?? "Écrivez un nombre.";
  if (Math.abs(n) >= 1e8) return "Nombre trop grand.";
  if (n < 0 && (poste === POSTE_RENDEMENT || poste === POSTE_PRIX)) return "Pas de nombre négatif.";
  return null;
}

export function validerBudget(
  saisie: SaisieBudget,
  syntheses: readonly string[],
): { ok: true; valeurs: BudgetEcrit } | { ok: false; erreurs: ErreursBudget; bandeau: string } {
  const connues = new Map<string, Pick<CaseEcrite, "syntheseId" | "poste">>([[CASE_TSA, { syntheseId: null, poste: POSTE_TSA }]]);
  for (const id of syntheses) for (const poste of POSTES) if (poste !== POSTE_TSA) connues.set(cleCase(id, poste), { syntheseId: id, poste });

  const nom = saisie.nom.trim();
  const cases: CaseEcrite[] = [];
  const erreurs: Record<string, string> = {};
  for (const [cle, texte] of Object.entries(saisie.cases)) {
    const c = connues.get(cle);
    if (!c) {
      if (texte.trim()) erreurs[cle] = "Cette culture n'est plus dans la campagne.";
      continue;
    }
    if (!texte.trim()) {
      cases.push({ cle, ...c, valeur: null });
      continue;
    }
    const e = erreurCase(texte, c.poste);
    if (e) erreurs[cle] = e;
    else cases.push({ cle, ...c, valeur: Math.round(lireNombreFr(texte)! * 100) / 100 });
  }
  const n = Object.keys(erreurs).length + (nom ? 0 : 1);
  if (n)
    return {
      ok: false,
      erreurs: { ...(!nom && { nom: "Indiquez le nom du budget." }), ...(Object.keys(erreurs).length && { cases: erreurs }) },
      bandeau: n === 1 ? "1 erreur : corrigez la case en rouge." : `${n} erreurs : corrigez les cases en rouge.`,
    };
  return { ok: true, valeurs: { nom, cases } };
}
