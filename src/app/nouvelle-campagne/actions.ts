"use server";
/** Créer la campagne suivante : session vérifiée, propositions relues et contrôles refaits côté serveur. */
import type { z } from "zod";
import { exigerSession } from "@/lib/auth/session";
import { nombreFr } from "@/lib/calculs/format";
import { slugCampagne } from "@/lib/donnees/campagnes";
import { ecrireCampagne, preparerCampagne } from "@/lib/donnees/formulaire-campagne";
import { ERREUR_CULTURES, saisieCampagneSchema, validerChamps, validerReport, type ErreursChamps } from "@/lib/formulaires/campagne";
import { logError } from "@/lib/logger";

export type ResultatCampagne =
  | { ok: true; slug: string; recap: { k: string; v: string }[] }
  | { ok: false; etape?: 1 | 2 | 3; erreursChamps?: ErreursChamps; erreursReport?: Record<string, string>; bandeau: string };

const MSG_PANNE = "L'enregistrement n'a pas marché, rien n'a été changé. Réessayez dans un moment.";

export async function creerCampagneAction(brut: z.input<typeof saisieCampagneSchema>): Promise<ResultatCampagne> {
  await exigerSession();
  const e = saisieCampagneSchema.safeParse(brut);
  if (!e.success) return { ok: false, bandeau: MSG_PANNE };
  const s = e.data;
  let ecriture = false;
  try {
    const p = await preparerCampagne();
    if (!p || p.annee !== s.annee) return { ok: false, bandeau: "Cette campagne est déjà créée." };

    const champs = validerChamps(s.champs, p.sources, p.parcelles);
    if (!champs.ok) return { ok: false, etape: 1, erreursChamps: champs.erreurs, bandeau: champs.bandeau };
    const cultures = p.cultures.filter((c) => c.verrouillee || s.cultures.includes(c.id));
    if (!cultures.length) return { ok: false, etape: 2, bandeau: ERREUR_CULTURES };
    const reports = validerReport(p.propositions, s.quantites);
    if (!reports.ok) return { ok: false, etape: 3, erreursReport: reports.erreurs, bandeau: reports.bandeau };

    ecriture = true;
    await ecrireCampagne(p, { champs: champs.champs, cultures: cultures.map((c) => c.id), reports: reports.reports });
    const ha = champs.champs.reduce((a, c) => a + c.surfacePacHa, 0);
    const eur = reports.reports.reduce((a, r) => a + r.valeurEur, 0);
    const n = (x: number, mot: string) => `${x} ${mot}${x > 1 ? "s" : ""}`;
    return {
      ok: true,
      slug: slugCampagne(p.nom),
      recap: [
        { k: "Champs repris", v: `${champs.champs.length} · ${nombreFr(ha, 2)} ha` },
        { k: "Cultures", v: cultures.map((c) => c.nom).join(", ") },
        { k: "Stock reporté", v: `${n(reports.reports.length, "produit")} · ${nombreFr(eur, 2)} €` },
      ],
    };
  } catch (err) {
    logError("campagne.creer", err, { annee: s.annee });
    return {
      ok: false,
      bandeau: ecriture ? "L'enregistrement s'est arrêté en route. Cliquez de nouveau sur « Créer la campagne » pour le terminer." : MSG_PANNE,
    };
  }
}
