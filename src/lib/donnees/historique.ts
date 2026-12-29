import "server-only";
import { lire } from "@/lib/airtable/acces";
import type { Campagne } from "@/lib/airtable/schemas";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import { construireHistorique, type Historique } from "@/lib/calculs/historique";

/** Campagnes qui ont un chiffre d'affaires (une campagne à peine commencée fausserait la comparaison). */
export async function chargerHistorique(toutes: readonly Campagne[]): Promise<Historique> {
  const lignes = await lire(defSynthese);
  return construireHistorique(
    toutes
      .filter((c) => (c.totalChiffreDaffairesEur ?? 0) !== 0)
      .sort((a, b) => a.nom!.localeCompare(b.nom!))
      .map((c) => ({
        nom: c.nom!,
        bonusTsaNonReparti: c.bonusTsaNonReparti,
        aVerifier: c.aVerifier,
        lignes: lignes.filter((l) => l.campagne === c.id),
      })),
  );
}
