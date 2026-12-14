import "server-only";
/**
 * Données de l'écran Admin : lit Airtable (par ID) et prépare les entrées de `construireAdmin`
 * (src/lib/calculs/admin.ts). Rien ne plante si un lien manque :
 * - parcelles, champs (toutes campagnes) et cultures : tables entières (petites) ;
 * - assolement = les lignes liées à la campagne affichée (`Campagnes.Assolement`).
 */
import { lire, lireParIds } from "@/lib/airtable/acces";
import type { Campagne } from "@/lib/airtable/schemas";
import { assolement as defAssolement } from "@/lib/airtable/schemas/assolement";
import { champs as defChamps } from "@/lib/airtable/schemas/champs";
import { cultures as defCultures } from "@/lib/airtable/schemas/cultures";
import { parcellaire as defParcellaire } from "@/lib/airtable/schemas/parcellaire";
import { construireAdmin, type EcranAdmin } from "@/lib/calculs/admin";

export async function chargerAdmin(campagne: Campagne | undefined, toutes: readonly Campagne[]): Promise<EcranAdmin> {
  const [parcelles, champs, cultures, assolement] = await Promise.all([
    lire(defParcellaire),
    lire(defChamps),
    lire(defCultures),
    campagne ? lireParIds(defAssolement, campagne.assolement) : Promise.resolve([]),
  ]);
  return construireAdmin({
    campagneId: campagne?.id ?? null,
    campagnes: toutes,
    parcelles,
    champs,
    assolement,
    cultures,
  });
}
