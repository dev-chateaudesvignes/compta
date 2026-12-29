"use server";
/** Budgets prévisionnels : créer, enregistrer, supprimer. Chaque action vérifie la session et relit la base. */
import { z } from "zod";
import { estIdAirtable, idAirtable } from "@/lib/airtable/id";
import { exigerSession } from "@/lib/auth/session";
import { actualiserBudget, creerBudget, enregistrerBudget, lireBudget, supprimerBudget } from "@/lib/donnees/budget";
import { campagneDuSlug, chargerCampagnes } from "@/lib/donnees/campagnes";
import { saisieBudgetSchema, validerBudget, type ErreursBudget } from "@/lib/formulaires/budget";
import { MSG_PANNE, MSG_SUPPRESSION_PARTIELLE, refus, type ResultatSimple } from "@/lib/formulaires/resultats";
import { logError } from "@/lib/logger";

const MSG_PARTIEL = "L'enregistrement s'est arrêté en route. Cliquez de nouveau sur « Enregistrer le budget » pour le terminer.";
const MSG_CREATION = "Le nouveau budget n'est pas terminé. Cliquez de nouveau sur « + Nouveau budget ».";
const MSG_DISPARU = "Ce budget n'existe plus : il a peut-être été supprimé.";

export type ResultatCreation = { ok: true; id: string } | { ok: false; message: string };
const entreeCreation = z.strictObject({
  campagne: z.string().max(40),
  /** Budgets affichés. */
  connus: z.array(idAirtable).max(500),
  reprise: z.strictObject({ ecouleMs: z.number().min(0).max(7 * 86_400_000) }).optional(),
});

export async function creerBudgetAction(brut: z.input<typeof entreeCreation>): Promise<ResultatCreation> {
  await exigerSession();
  const e = entreeCreation.safeParse(brut);
  if (!e.success) return { ok: false, message: MSG_PANNE };
  try {
    const campagne = campagneDuSlug(await chargerCampagnes(), e.data.campagne);
    if (!campagne) return { ok: false, message: MSG_PANNE };
    return { ok: true, id: await creerBudget(campagne, e.data) };
  } catch (err) {
    logError("budget.creer", err);
    return { ok: false, message: MSG_CREATION };
  }
}

export type ResultatBudget = { ok: true } | { ok: false; erreurs: ErreursBudget; bandeau: string };
const entree = z.strictObject({ id: idAirtable, saisie: saisieBudgetSchema });

export async function enregistrerBudgetAction(brut: z.input<typeof entree>): Promise<ResultatBudget> {
  await exigerSession();
  const e = entree.safeParse(brut);
  if (!e.success) return refus(MSG_PANNE);
  let ecritureCommencee = false;
  try {
    const budget = await lireBudget(e.data.id);
    if (!budget) return refus(MSG_DISPARU);
    const toutes = await chargerCampagnes();
    const campagne = toutes.find((c) => c.id === budget.campagne);
    if (!campagne) return refus(MSG_PANNE);
    const r = validerBudget(e.data.saisie, campagne.synthese);
    if (!r.ok) return r;
    ecritureCommencee = true;
    await enregistrerBudget(budget, r.valeurs, campagne, toutes);
    return { ok: true };
  } catch (err) {
    logError("budget.enregistrer", err, { id: e.data.id });
    return refus(ecritureCommencee ? MSG_PARTIEL : MSG_PANNE);
  }
}

export async function actualiserBudgetAction(id: string): Promise<ResultatSimple> {
  await exigerSession();
  if (!estIdAirtable(id)) return { ok: false, message: MSG_PANNE };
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

export async function supprimerBudgetAction(id: string): Promise<ResultatSimple> {
  await exigerSession();
  if (!estIdAirtable(id)) return { ok: false, message: MSG_PANNE };
  try {
    const budget = await lireBudget(id);
    if (!budget) return { ok: true }; // déjà supprimé (réponse perdue, autre onglet)
    const campagne = (await chargerCampagnes()).find((c) => c.id === budget.campagne);
    if (campagne && campagne.budgets.length < 2) return { ok: false, message: "C'est le dernier budget : il ne peut pas être supprimé." };
    await supprimerBudget(budget);
    return { ok: true };
  } catch (err) {
    logError("budget.supprimer", err, { id });
    return { ok: false, message: MSG_SUPPRESSION_PARTIELLE };
  }
}
