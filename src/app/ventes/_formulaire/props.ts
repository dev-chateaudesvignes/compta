import "server-only";
import { slugNom } from "@/components/onglets";
import type { Campagne, LigneSynthese } from "@/lib/airtable/schemas";
import { slugCampagne } from "@/lib/donnees/campagnes";

/** Campagne et liens de retour (onglet de chaque culture dans /ventes). */
export function liensVentes(campagne: Campagne, synthese: readonly LigneSynthese[]) {
  const slug = slugCampagne(campagne.nom!);
  const retour = `/ventes?campagne=${slug}`;
  const retours = Object.fromEntries(
    synthese.map((s) => [s.id, `${retour}&culture=${slugNom(s.nomCulture ?? null, s.culture ?? s.id)}`]),
  );
  return { campagne: { slug, nom: campagne.nom! }, retour, retours };
}
