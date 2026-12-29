import "server-only";
import { campagneLogique, type CampagneDatee, type SaisieDatee } from "@/lib/calculs/dates";
import { aujourdhui } from "@/lib/donnees/dates";
import { lire } from "@/lib/airtable/acces";
import { campagnes as defCampagnes } from "@/lib/airtable/schemas/campagnes";
import type { Campagne } from "@/lib/airtable/schemas";
import { un, type Parametre } from "@/lib/url";

/** « 2024 / 2025 » → « 2024-2025 » (paramètre d'URL lisible). */
export const slugCampagne = (nom: string) => nom.replace(/\s*\/\s*/g, "-").replace(/\s+/g, "");

/** Campagne d'une adresse (« 2024-2025 »). */
export const campagneDuSlug = (toutes: readonly Campagne[], slug: string | undefined) =>
  toutes.find((c) => c.nom && slugCampagne(c.nom) === slug);

export type ChoixCampagne = { slug: string; nom: string };

/** Campagnes envoyées aux formulaires Achat et Usage ; `ouverte` = on peut y saisir (cultures connues, pas terminée). */
export type CampagneDuFormulaire = CampagneDatee & ChoixCampagne & { ouverte: boolean };
export const campagnesDuFormulaire = (toutes: readonly Campagne[], ouverte: (c: Campagne) => boolean): CampagneDuFormulaire[] =>
  toutes.map((c) => ({
    slug: slugCampagne(c.nom!),
    nom: c.nom!,
    dateDeDebut: c.dateDeDebut,
    dateDeFin: c.dateDeFin,
    anneeDeRecolte: c.anneeDeRecolte,
    ouverte: c.statut !== "À venir" && c.synthese.length > 0 && ouverte(c),
  }));

export async function chargerCampagnes(): Promise<Campagne[]> {
  const toutes = await lire(defCampagnes);
  return toutes
    .filter((c) => c.nom)
    .sort((a, b) => (b.dateDeDebut ?? b.nom ?? "").localeCompare(a.dateDeDebut ?? a.nom ?? ""));
}

/**
 * Campagnes proposées dans le menu : celles qui ont des lignes Synthèse, plus celle « En cours ».
 * Une campagne « À venir » est en préparation (assistant « Nouvelle campagne » interrompu) : pas proposée.
 * Campagne par défaut : la plus récente qui a un chiffre d'affaires, sinon celle « En cours », sinon la plus récente ;
 * dans un formulaire de saisie (`saisie`), la campagne logique à la date du jour (décision du 15/12/2026).
 * `parametre` : ?campagne=… de l'adresse. `choisie` : la campagne vient de l'adresse (choisie par l'utilisateur), pas du défaut.
 */
export function choisirCampagne(toutes: Campagne[], parametre?: Parametre, saisie?: SaisieDatee) {
  const slug = un(parametre);
  const proposees = toutes.filter((c) => c.statut !== "À venir" && (c.synthese.length > 0 || c.statut === "En cours"));
  const demandee = slug ? campagneDuSlug(proposees, slug) : undefined;
  const parDefaut =
    (saisie && campagneLogique(proposees, saisie, aujourdhui())) ??
    proposees.find((c) => (c.totalChiffreDaffairesEur ?? 0) !== 0) ??
    proposees.find((c) => c.statut === "En cours") ??
    proposees[0];
  const courante = demandee ?? parDefaut;
  return {
    courante,
    slugCourante: courante && slugCampagne(courante.nom!),
    choisie: demandee !== undefined,
    liste: proposees.map((c): ChoixCampagne => ({ slug: slugCampagne(c.nom!), nom: c.nom! })),
  };
}
