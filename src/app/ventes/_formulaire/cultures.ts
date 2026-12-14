/**
 * Cultures proposées dans le formulaire Vente : lignes Synthèse de la campagne avec une surface PAC > 0
 * (comme `culturesPourVente`), plus la ligne actuelle d'une vente modifiée. Ordre `Cultures.Ordre`.
 * `seLivre: false` (Jachère) : grisée pour la vente de grain (décision du 27/11). Pur.
 */
import { parOrdre } from "@/lib/calculs/livraisons";

export type CultureVenteVue = { syntheseId: string; nom: string; couleur: string; seLivre: boolean };

type LigneSynthese = { id: string; nomCulture?: string; couleur?: string; ordre?: number; seLivre?: boolean; surfacePacHa?: number };

export function culturesVente(synthese: readonly LigneSynthese[], enPlus?: string): CultureVenteVue[] {
  return synthese
    .filter((s) => (s.surfacePacHa ?? 0) > 0 || s.id === enPlus)
    .map((s) => ({ ...s, nom: s.nomCulture }))
    .sort(parOrdre)
    .map((s) => ({ syntheseId: s.id, nom: s.nomCulture ?? "à vérifier", couleur: s.couleur ?? "#6B7280", seLivre: s.seLivre !== false }));
}
