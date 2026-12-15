import "server-only";
/**
 * Budgets prévisionnels : un Budget + ses Budget valeurs (une par case tapée). Un nouveau budget part d'une copie du
 * précédent. Chaque écriture compare avec la base : la relancer après une coupure termine le travail sans doublon.
 */
import { lireParIds } from "@/lib/airtable/acces";
import { creerBrut, creerPlusieursBrut, modifierBrut, modifierPlusieursBrut, supprimerBrut, supprimerPlusieursBrut } from "@/lib/airtable/client";
import { TABLES } from "@/lib/airtable/fields";
import type { Campagne } from "@/lib/airtable/schemas";
import { budgetValeurs as defValeurs, budgets as defBudgets } from "@/lib/airtable/schemas/budgets";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import { baseBudget, CASE_TSA, cleCase, nomNouveauBudget, POSTE_TSA, type BaseBudget, type Poste } from "@/lib/calculs/budget";
import { creeDepuisEssais } from "@/lib/formulaires/essais";
import type { BudgetEcrit, CaseEcrite } from "@/lib/formulaires/budget";
import { aujourdhui } from "./dates";

const B = TABLES.budgets.fields;
const V = TABLES.budgetValeurs.fields;

/** Budget envoyé à l'écran : valeurs tapées, par case. */
export type Budget = { id: string; nom: string; valeurs: Record<string, number> };

async function lireBudgets(ids: readonly string[]) {
  const budgets = await lireParIds(defBudgets, ids);
  return budgets.sort((a, b) => (a.dateDeCreation ?? "").localeCompare(b.dateDeCreation ?? "") || (a.creeLe ?? "").localeCompare(b.creeLe ?? ""));
}
type BudgetLu = Awaited<ReturnType<typeof lireBudgets>>[number];
const lireValeurs = (budgets: readonly BudgetLu[]) => lireParIds(defValeurs, budgets.flatMap((b) => b.budgetValeurs));
type ValeurLue = Awaited<ReturnType<typeof lireValeurs>>[number];

/** Case d'une valeur lue ; undefined si elle est incomplète (culture supprimée, poste vidé à la main). */
function caseDe(v: ValeurLue): string | undefined {
  if (v.poste === POSTE_TSA) return CASE_TSA;
  return v.synthese && v.poste ? cleCase(v.synthese, v.poste as Poste) : undefined;
}

const tries = (toutes: readonly Campagne[]) => [...toutes].sort((a, b) => (a.anneeDeRecolte ?? 0) - (b.anneeDeRecolte ?? 0));

export async function chargerPrevisionnel(campagne: Campagne, toutes: readonly Campagne[]): Promise<{ base: BaseBudget; budgets: Budget[] }> {
  const precedente = tries(toutes).findLast((c) => c.anneeDeRecolte !== undefined && c.anneeDeRecolte < (campagne.anneeDeRecolte ?? 0));
  const [cultures, culturesPrecedentes, budgets] = await Promise.all([
    lireParIds(defSynthese, campagne.synthese),
    lireParIds(defSynthese, precedente?.synthese ?? []),
    lireBudgets(campagne.budgets),
  ]);
  const valeurs = await lireValeurs(budgets);
  return {
    base: baseBudget({ campagne, cultures, precedente, culturesPrecedentes }),
    budgets: budgets.map((b) => ({
      id: b.id,
      nom: b.nom ?? "Sans nom",
      valeurs: Object.fromEntries(
        valeurs.filter((v) => v.budget === b.id && v.valeur !== undefined).flatMap((v) => (caseDe(v) ? [[caseDe(v)!, v.valeur!]] : [])),
      ),
    })),
  };
}

/** Écrit les cases dans la base : créées, modifiées, ou supprimées (vidées) ; les autres ne bougent pas. */
async function ecrireCases(budgetId: string, existantes: readonly ValeurLue[], cases: readonly CaseEcrite[]): Promise<void> {
  const creer: CaseEcrite[] = [];
  const modifier: { id: string; champs: Record<string, unknown> }[] = [];
  const supprimer: string[] = [];
  for (const c of cases) {
    const [garde, ...doublons] = existantes.filter((v) => caseDe(v) === c.cle);
    supprimer.push(...doublons.map((d) => d.id));
    if (c.valeur === null) {
      if (garde) supprimer.push(garde.id);
    } else if (!garde) creer.push(c);
    else if (garde.valeur !== c.valeur) modifier.push({ id: garde.id, champs: { [V.valeur.id]: c.valeur } });
  }
  await modifierPlusieursBrut("budgetValeurs", modifier);
  await creerPlusieursBrut(
    "budgetValeurs",
    creer.map((c) => ({
      [V.cle.id]: `${budgetId}-${c.syntheseId ?? "Total"}-${c.poste}`,
      [V.budget.id]: [budgetId],
      ...(c.syntheseId && { [V.synthese.id]: [c.syntheseId] }),
      [V.poste.id]: c.poste,
      [V.valeur.id]: c.valeur,
    })),
  );
  await supprimerPlusieursBrut("budgetValeurs", supprimer);
}

/**
 * Nouveau budget = copie du dernier. `reprise` : essai précédent dont la réponse s'est perdue ; le budget qu'il a créé
 * (récent, inconnu de l'écran) est terminé au lieu d'en créer un autre.
 */
export async function creerBudget(campagne: Campagne, o: { connus: readonly string[]; reprise?: { ecouleMs: number } }): Promise<string> {
  const budgets = await lireBudgets(campagne.budgets);
  const recent = o.reprise && creeDepuisEssais(o.reprise);
  const commence = recent && budgets.findLast((b) => !o.connus.includes(b.id) && recent(b));
  const modele = budgets.findLast((b) => b.id !== commence?.id);
  const valeurs = await lireValeurs([modele, commence].filter((b) => b !== undefined));
  const id =
    commence?.id ??
    (await creerBrut("budgets", {
      [B.nom.id]: nomNouveauBudget(aujourdhui(), budgets.map((b) => b.nom ?? "")),
      [B.campagne.id]: [campagne.id],
      [B.dateDeCreation.id]: aujourdhui(),
    }));
  const copie = new Map<string, CaseEcrite>();
  for (const v of valeurs) {
    const cle = caseDe(v);
    if (v.budget !== modele?.id || !cle || v.valeur === undefined) continue;
    copie.set(cle, { cle, syntheseId: v.synthese ?? null, poste: v.poste as Poste, valeur: v.valeur });
  }
  await ecrireCases(id, valeurs.filter((v) => v.budget === commence?.id), [...copie.values()]);
  return id;
}

export async function lireBudget(id: string): Promise<BudgetLu | undefined> {
  return (await lireParIds(defBudgets, [id]))[0];
}

export async function enregistrerBudget(budget: BudgetLu, voulu: BudgetEcrit): Promise<void> {
  if (voulu.nom !== budget.nom) await modifierBrut("budgets", budget.id, { [B.nom.id]: voulu.nom });
  await ecrireCases(budget.id, await lireValeurs([budget]), voulu.cases);
}

/** Les valeurs d'abord : une coupure laisse un budget à supprimer de nouveau, jamais de valeurs orphelines. */
export async function supprimerBudget(budget: BudgetLu): Promise<void> {
  await supprimerPlusieursBrut("budgetValeurs", budget.budgetValeurs);
  await supprimerBrut("budgets", budget.id);
}
