import "server-only";
import { slugNom } from "@/components/onglets";
import type { Campagne } from "@/lib/airtable/schemas";
import { slugCampagne } from "@/lib/donnees/campagnes";
import type { SyntheseLue } from "@/lib/donnees/formulaire-vente";

/** Campagne et liens de retour (onglet de chaque culture dans /ventes). */
export function liensVentes(campagne: Campagne, synthese: readonly SyntheseLue[]) {
  const slug = slugCampagne(campagne.nom!);
  const retour = `/ventes?campagne=${slug}`;
  const retours = Object.fromEntries(
    synthese.map((s) => [s.id, `${retour}&culture=${slugNom(s.nomCulture ?? null, s.culture ?? s.id)}`]),
  );
  return { campagne: { slug, nom: campagne.nom! }, retour, retours };
}

/** Nombre enregistré prêt à être modifié (« 1234,5 »), sans arrondi. */
export const versSaisie = (v: number | undefined | null) => (v === undefined || v === null ? "" : String(v).replace(".", ","));
