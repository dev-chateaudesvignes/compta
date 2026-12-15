"use server";
/** Budgets prévisionnels : créer, enregistrer, supprimer. Chaque action vérifie la session et relit la base. */
import { z } from "zod";
import { exigerSession } from "@/lib/auth/session";
import { actualiserBudget, creerBudget, enregistrerBudget, lireBudget, supprimerBudget } from "@/lib/donnees/budget";
import { chargerCampagnes, slugCampagne } from "@/lib/donnees/campagnes";
import { saisieBudgetSchema, validerBudget, type ErreursBudget } from "@/lib/formulaires/budget";
import { logError } from "@/lib/logger";

const MSG_PANNE = "L'enregistrement n'a pas marché, rien n'a été changé. Réessayez dans un moment.";
const MSG_PARTIEL = "L'enregistrement s'est arrêté en route. Cliquez de nouveau sur « Enregistrer le budget » pour le terminer.";
const MSG_CREATION = "Le nouveau budget n'est pas terminé. Cliquez de nouveau sur « + Nouveau budget ».";
const MSG_DISPARU = "Ce budget n'existe plus : il a peut-être été supprimé.";

const recId = z.string().regex(/^rec[A-Za-z0-9]{14}$/);

export type ResultatCreation = { ok: true; id: string } | { ok: false; message: string };
const entreeCreation = z.strictObject({
  campagne: z.string().max(40),
  /** Budgets affichés. */
  connus: z.array(recId).max(500),
  reprise: z.strictObject({ ecouleMs: z.number().min(0).max(7 * 86_400_000) }).optional(),
});

export async function creerBudgetAction(brut: z.input<typeof entreeCreation>): Promise<ResultatCreation> {
  await exigerSession();
  const e = entreeCreation.safeParse(brut);
  if (!e.success) return { ok: false, message: MSG_PANNE };
  try {
    const campagne = (await chargerCampagnes()).find((c) => slugCampagne(c.nom!) === e.data.campagne);
    if (!campagne) return { ok: false, message: MSG_PANNE };
    return { ok: true, id: await creerBudget(campagne, e.data) };
  } catch (err) {
    logError("budget.creer", err);
    return { ok: false, message: MSG_CREATION };
  }
}

export type ResultatBudget = { ok: true } | { ok: false; erreurs: ErreursBudget; bandeau: string };
const entree = z.strictObject({ id: recId, saisie: saisieBudgetSchema });

export async function enregistrerBudgetAction(brut: z.input<typeof entree>): Promise<ResultatBudget> {
  await exigerSession();
  const e = entree.safeParse(brut);
  if (!e.success) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
  let ecritureCommencee = false;
  try {
    const budget = await lireBudget(e.data.id);
    if (!budget) return { ok: false, erreurs: {}, bandeau: MSG_DISPARU };
    const toutes = await chargerCampagnes();
    const campagne = toutes.find((c) => c.id === budget.campagne);
    if (!campagne) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
    const r = validerBudget(e.data.saisie, campagne.synthese);
    if (!r.ok) return r;
    ecritureCommencee = true;
    await enregistrerBudget(budget, r.valeurs, campagne, toutes);
    return { ok: true };
  } catch (err) {
    logError("budget.enregistrer", err, { id: e.data.id });
    return { ok: false, erreurs: {}, bandeau: ecritureCommencee ? MSG_PARTIEL : MSG_PANNE };
  }
}

export async function actualiserBudgetAction(id: string): Promise<{ ok: true } | { ok: false; message: string }> {
  await exigerSession();
  if (!recId.safeParse(id).success) return { ok: false, message: MSG_PANNE };
  try {
    const budget = await lireBudget(id);
    if (!budget) return { ok: false, message: MSG_DISPARU };
    const toutes = await chargerCampagnes();
    const campagne = toutes.find((c) => c.id === budget.campagne);
    if (!campagne) return { ok: false, message: MSG_PANNE };
    await actualiserBudget(budget, campagne, toutes);
    return { ok: true };
  } catch (err) {
    logError("budget.actualiser", err, { id });
    return { ok: false, message: "L'actualisation s'est arrêtée en route. Cliquez de nouveau sur « Oui, actualiser » pour la terminer." };
  }
}

export async function supprimerBudgetAction(id: string): Promise<{ ok: true } | { ok: false; message: string }> {
  await exigerSession();
  if (!recId.safeParse(id).success) return { ok: false, message: MSG_PANNE };
  try {
    const budget = await lireBudget(id);
    if (!budget) return { ok: true }; // déjà supprimé (réponse perdue, autre onglet)
    const campagne = (await chargerCampagnes()).find((c) => c.id === budget.campagne);
    if (campagne && campagne.budgets.length < 2) return { ok: false, message: "C'est le dernier budget : il ne peut pas être supprimé." };
    await supprimerBudget(budget);
    return { ok: true };
  } catch (err) {
    logError("budget.supprimer", err, { id });
    return { ok: false, message: "La suppression s'est arrêtée en route. Cliquez de nouveau sur « Oui, supprimer » pour la terminer." };
  }
}
