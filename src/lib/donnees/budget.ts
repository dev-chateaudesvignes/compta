import "server-only";
/**
 * Budgets prévisionnels : un Budget + ses Budget valeurs (une par case tapée). Un nouveau budget part d'une copie du
 * précédent. Il est figé à son premier enregistrement : surfaces et valeurs grises sont gardées elles aussi (clé finissant
 * par FIN_FIGE), et ne changent plus que par « Actualiser ». Chaque écriture compare avec la base : la relancer après une coupure termine le travail sans doublon.
 */
import { lireParIds } from "@/lib/airtable/acces";
import { creerBrut, creerPlusieursBrut, modifierBrut, modifierPlusieursBrut, supprimerBrut, supprimerPlusieursBrut } from "@/lib/airtable/client";
import { TABLES } from "@/lib/airtable/fields";
import type { Campagne } from "@/lib/airtable/schemas";
import { budgetValeurs as defValeurs, budgets as defBudgets } from "@/lib/airtable/schemas/budgets";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import { baseBudget, CASE_TSA, cleCase, figer, nomNouveauBudget, POSTE_TSA, type BaseBudget, type ColonneBudget, type Fige, type Poste } from "@/lib/calculs/budget";
import { creeDepuisEssais } from "@/lib/formulaires/essais";
import type { BudgetEcrit, CaseEcrite } from "@/lib/formulaires/budget";
import { aujourdhui } from "./dates";

const B = TABLES.budgets.fields;
const V = TABLES.budgetValeurs.fields;

/** Budget envoyé à l'écran : valeurs tapées, par case. */
export type Budget = { id: string; nom: string; valeurs: Record<string, number>; /** null = pas encore enregistré. */ fige: Fige | null };

const FIN_FIGE = "-figé";
const FIN_SURFACE = `-Surface${FIN_FIGE}`;
const estFigee = (v: ValeurLue) => !!v.cle?.endsWith(FIN_FIGE);
const estSurface = (v: ValeurLue) => !!v.cle?.endsWith(FIN_SURFACE);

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

/** Surfaces d'aujourd'hui et valeurs grises, tirées de la campagne `precedente`. */
async function chargerBase(campagne: Campagne, toutes: readonly Campagne[]): Promise<{ base: BaseBudget; colonnes: ColonneBudget[]; precedente?: string }> {
  const precedente = tries(toutes).findLast((c) => c.anneeDeRecolte !== undefined && c.anneeDeRecolte < (campagne.anneeDeRecolte ?? 0));
  const [cultures, culturesPrecedentes] = await Promise.all([
    lireParIds(defSynthese, campagne.synthese),
    lireParIds(defSynthese, precedente?.synthese ?? []),
  ]);
  return {
    base: baseBudget({ cultures, precedente, culturesPrecedentes }),
    colonnes: cultures.map(({ id, nomCulture, couleur, ordre }) => ({ id, nomCulture, couleur, ordre, aVerifier: [] })),
    precedente: culturesPrecedentes.length ? precedente?.nom : undefined,
  };
}

/**
 * Ce qui a été figé ; null si rien. Les surfaces sont écrites en dernier et d'un coup : sans elles, l'enregistrement s'est
 * arrêté en route et le budget n'est pas encore figé.
 */
function lireFige(valeurs: readonly ValeurLue[]): Fige | null {
  const fige: Fige = { surfaces: {}, grises: {} };
  for (const v of valeurs.filter(estFigee)) {
    if (v.valeur === undefined) continue;
    if (estSurface(v)) {
      if (v.synthese) fige.surfaces[v.synthese] = v.valeur;
    } else if (caseDe(v)) fige.grises[caseDe(v)!] = v.valeur;
  }
  return Object.keys(fige.surfaces).length ? fige : null;
}

export async function chargerPrevisionnel(
  campagne: Campagne,
  toutes: readonly Campagne[],
): Promise<{ base: BaseBudget; colonnes: ColonneBudget[]; precedente?: string; budgets: Budget[] }> {
  const [{ base, colonnes, precedente }, budgets] = await Promise.all([chargerBase(campagne, toutes), lireBudgets(campagne.budgets)]);
  const valeurs = await lireValeurs(budgets);
  return {
    base,
    colonnes,
    precedente,
    budgets: budgets.map((b) => ({
      id: b.id,
      nom: b.nom ?? "Sans nom",
      valeurs: Object.fromEntries(
        valeurs.filter((v) => v.budget === b.id && !estFigee(v) && v.valeur !== undefined).flatMap((v) => (caseDe(v) ? [[caseDe(v)!, v.valeur!]] : [])),
      ),
      fige: lireFige(valeurs.filter((v) => v.budget === b.id)),
    })),
  };
}

/** Écrit les cases dans la base : créées, modifiées, ou supprimées (vidées) ; les autres ne bougent pas. */
async function ecrireCases(budgetId: string, existantes: readonly ValeurLue[], cases: readonly CaseEcrite[]): Promise<void> {
  const creer: CaseEcrite[] = [];
  const modifier: { id: string; champs: Record<string, unknown> }[] = [];
  const supprimer: string[] = [];
  for (const c of cases) {
    const [garde, ...doublons] = existantes.filter((v) => !estFigee(v) && caseDe(v) === c.cle);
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
    if (v.budget !== modele?.id || estFigee(v) || !cle || v.valeur === undefined) continue;
    copie.set(cle, { cle, syntheseId: v.synthese ?? null, poste: v.poste as Poste, valeur: v.valeur });
  }
  await ecrireCases(id, valeurs.filter((v) => v.budget === commence?.id), [...copie.values()]);
  return id;
}

export async function lireBudget(id: string): Promise<BudgetLu | undefined> {
  return (await lireParIds(defBudgets, [id]))[0];
}

/** Garde les surfaces et les valeurs grises du jour avec le budget ; remplace celles déjà gardées. */
async function ecrireFige(budgetId: string, valeurs: readonly ValeurLue[], fige: Fige): Promise<void> {
  type Ligne = { cle: string; syntheseId: string | null; poste?: string; valeur: number };
  const grises = Object.entries(fige.grises).map(([cle, valeur]): Ligne => {
    const [id, poste] = cle.split("|");
    const syntheseId = cle === CASE_TSA ? null : id;
    return { cle: `${budgetId}-${syntheseId ?? "Total"}-${poste}${FIN_FIGE}`, syntheseId, poste, valeur };
  });
  const surfaces = Object.entries(fige.surfaces).map(([id, valeur]): Ligne => ({ cle: `${budgetId}-${id}${FIN_SURFACE}`, syntheseId: id, valeur }));
  const deja = new Map(valeurs.filter(estFigee).map((v) => [v.cle!, v]));
  const voulues = new Set([...grises, ...surfaces].map((l) => l.cle));
  const creer = (lignes: Ligne[]) =>
    creerPlusieursBrut(
      "budgetValeurs",
      lignes.filter((l) => !deja.has(l.cle)).map((l) => ({
        [V.cle.id]: l.cle,
        [V.budget.id]: [budgetId],
        ...(l.syntheseId && { [V.synthese.id]: [l.syntheseId] }),
        ...(l.poste && { [V.poste.id]: l.poste }),
        [V.valeur.id]: l.valeur,
      })),
    );
  await modifierPlusieursBrut(
    "budgetValeurs",
    [...grises, ...surfaces].flatMap((l) => {
      const v = deja.get(l.cle);
      return v && v.valeur !== l.valeur ? [{ id: v.id, champs: { [V.valeur.id]: l.valeur } }] : [];
    }),
  );
  await creer(grises);
  await supprimerPlusieursBrut("budgetValeurs", valeurs.filter((v) => estFigee(v) && (!voulues.has(v.cle!) || deja.get(v.cle!) !== v)).map((v) => v.id));
  await creer(surfaces);
}

export async function enregistrerBudget(budget: BudgetLu, voulu: BudgetEcrit, campagne: Campagne, toutes: readonly Campagne[]): Promise<void> {
  const valeurs = await lireValeurs([budget]);
  if (voulu.nom !== budget.nom) await modifierBrut("budgets", budget.id, { [B.nom.id]: voulu.nom });
  await ecrireCases(budget.id, valeurs, voulu.cases);
  if (!lireFige(valeurs)) await ecrireFige(budget.id, valeurs, figer((await chargerBase(campagne, toutes)).base));
}

/** Remplace les surfaces et les valeurs grises par celles du jour ; les valeurs tapées ne bougent pas. */
export async function actualiserBudget(budget: BudgetLu, campagne: Campagne, toutes: readonly Campagne[]): Promise<void> {
  await ecrireFige(budget.id, await lireValeurs([budget]), figer((await chargerBase(campagne, toutes)).base));
}

/** Les valeurs d'abord : une coupure laisse un budget à supprimer de nouveau, jamais de valeurs orphelines. */
export async function supprimerBudget(budget: BudgetLu): Promise<void> {
  await supprimerPlusieursBrut("budgetValeurs", budget.budgetValeurs);
  await supprimerBrut("budgets", budget.id);
}
