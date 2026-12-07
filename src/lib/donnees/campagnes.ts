import "server-only";
import { lire } from "@/lib/airtable/acces";
import { campagnes as defCampagnes } from "@/lib/airtable/schemas/campagnes";
import type { Campagne } from "@/lib/airtable/schemas";

/** « 2024 / 2025 » → « 2024-2025 » (paramètre d'URL lisible). */
export const slugCampagne = (nom: string) => nom.replace(/\s*\/\s*/g, "-").replace(/\s+/g, "");

export type ChoixCampagne = { slug: string; nom: string };

export async function chargerCampagnes(): Promise<Campagne[]> {
  const toutes = await lire(defCampagnes);
  return toutes
    .filter((c) => c.nom)
    .sort((a, b) => (b.dateDeDebut ?? b.nom ?? "").localeCompare(a.dateDeDebut ?? a.nom ?? ""));
}

/**
 * Campagnes proposées dans le menu : celles qui ont des lignes Synthèse, plus celle « En cours ».
 * Campagne par défaut : la plus récente qui a un chiffre d'affaires, sinon celle « En cours », sinon la plus récente.
 */
export function choisirCampagne(toutes: Campagne[], slug?: string) {
  const proposees = toutes.filter((c) => c.synthese.length > 0 || c.statut === "En cours");
  const demandee = slug ? proposees.find((c) => slugCampagne(c.nom!) === slug) : undefined;
  const parDefaut =
    proposees.find((c) => (c.totalChiffreDaffairesEur ?? 0) !== 0) ??
    proposees.find((c) => c.statut === "En cours") ??
    proposees[0];
  return {
    courante: demandee ?? parDefaut,
    liste: proposees.map((c): ChoixCampagne => ({ slug: slugCampagne(c.nom!), nom: c.nom! })),
  };
}
