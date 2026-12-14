import "server-only";
import { slugNom } from "@/components/onglets";
import type { Campagne } from "@/lib/airtable/schemas";
import { slugCampagne } from "@/lib/donnees/campagnes";
import type { ChoixCultureVue } from "@/lib/donnees/formulaire-livraison";
import type { CultureFormulaire } from "./FormulaireLivraison";

/** Ce que le formulaire reçoit du serveur (données déjà mises en forme, aucun ID de base ni jeton). */
export function propsFormulaire(campagne: Campagne, choix: ChoixCultureVue[]) {
  const slug = slugCampagne(campagne.nom!);
  const retour = `/livraisons?campagne=${slug}`;
  const cultures: CultureFormulaire[] = choix.map((c) => ({
    cultureId: c.cultureId,
    nom: c.nom,
    couleur: c.couleur,
    mesuresDeLivraison: c.mesuresDeLivraison,
    options: c.options,
  }));
  const retours = Object.fromEntries(choix.map((c) => [c.cultureId, `${retour}&culture=${slugNom(c.nom, c.cultureId)}`]));
  return { campagne: { slug, nom: campagne.nom! }, cultures, retours, retour };
}

/** Date du jour en France (aaaa-mm-jj), proposée par défaut. */
export const aujourdhui = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
