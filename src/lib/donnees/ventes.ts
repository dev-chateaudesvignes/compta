import "server-only";
/**
 * Données de l'écran Ventes pour une campagne : lit Airtable (par ID) et prépare les entrées de
 * `construireVentes` (src/lib/calculs/ventes.ts). Rien ne plante si un lien manque :
 * - lignes Synthèse = celles liées à la campagne ;
 * - ventes = celles liées à ces lignes Synthèse (une vente sans lien Synthèse n'a pas de campagne : invisible ici,
 *   comme une livraison sans Synthèse ni Assolement).
 */
import { lireParIds } from "@/lib/airtable/acces";
import type { Campagne } from "@/lib/airtable/schemas";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import { ventes as defVentes } from "@/lib/airtable/schemas/ventes";
import { construireVentes, type EcranVentes } from "@/lib/calculs/ventes";

export async function chargerVentes(campagne: Campagne | undefined): Promise<EcranVentes> {
  const lignesSynthese = campagne ? await lireParIds(defSynthese, campagne.synthese) : [];
  const ventes = await lireParIds(defVentes, [...new Set(lignesSynthese.flatMap((s) => s.ventes))]);
  return construireVentes({ synthese: lignesSynthese, ventes });
}
