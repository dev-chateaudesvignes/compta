"use server";
import { headers } from "next/headers";
import { modeAirtable } from "@/lib/airtable/base";
import { exigerSession } from "@/lib/auth/session";
import { changerStatut, creerSignalement, environnementCourant } from "@/lib/bugs/signalements";
import { saisieSignalementSchema, validerSignalement, type ErreursSignalement, type SaisieSignalement } from "@/lib/formulaires/signalement";
import { logError } from "@/lib/logger";

export type ResultatSignalement = { ok: true } | { ok: false; erreurs: ErreursSignalement; message?: string };
const MSG_PANNE = "Votre message n'est pas parti. Il est toujours là : réessayez dans un moment.";

/** Écrit la remarque dans le bug tracker (Source « signalé », Statut « Nouveau »). */
export async function envoyerSignalementAction(brut: SaisieSignalement): Promise<ResultatSignalement> {
  await exigerSession();
  const s = saisieSignalementSchema.safeParse(brut);
  if (!s.success) return { ok: false, erreurs: {}, message: MSG_PANNE };
  try {
    const r = validerSignalement(s.data, {
      base: modeAirtable() === "test" ? "Farm TEST" : "base de travail",
      navigateur: (await headers()).get("user-agent") ?? "inconnu",
    });
    if (!r.ok) return r;
    const { id, nouveau, statut } = await creerSignalement({ ...r, source: "signalé", environnement: environnementCourant() });
    // Même message déjà ouvert : pas de doublon, mais la nouvelle fois est notée.
    if (!nouveau) await changerStatut(id, statut, `Signalé de nouveau.\n${r.details}`);
    return { ok: true };
  } catch (err) {
    logError("signalement.envoyer", err);
    return { ok: false, erreurs: {}, message: MSG_PANNE };
  }
}
