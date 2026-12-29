/**
 * Cultures proposées dans le formulaire Vente : lignes Synthèse de la campagne avec une surface PAC > 0
 * (comme `culturesPourVente`), plus la ligne actuelle d'une vente modifiée. Ordre `Cultures.Ordre`.
 * `seLivre: false` (Jachère) : grisée pour la vente de grain (décision du 27/11). Pur.
 */
import { COULEUR_INCONNUE, parOrdreDeCulture } from "@/lib/calculs/cellule";

export type CultureVenteVue = { syntheseId: string; nom: string; couleur: string; seLivre: boolean };

type LigneSynthese = { id: string; nomCulture?: string; couleur?: string; ordre?: number; seLivre?: boolean; surfacePacHa?: number };

export function culturesVente(synthese: readonly LigneSynthese[], enPlus?: string): CultureVenteVue[] {
  return synthese
    .filter((s) => (s.surfacePacHa ?? 0) > 0 || s.id === enPlus)
    .sort(parOrdreDeCulture)
    .map((s) => ({ syntheseId: s.id, nom: s.nomCulture ?? "à vérifier", couleur: s.couleur ?? COULEUR_INCONNUE, seLivre: s.seLivre !== false }));
}
