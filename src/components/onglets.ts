/** Onglets culture (Livraisons, Ventes) : types et clé d'URL. Pur : ni React ni Airtable. */

/** Texte affiché ; `aVerifier` = en rouge. */
export type Aff = { texte: string; aVerifier: boolean };

export type OngletVue = {
  slug: string;
  nom: Aff;
  couleur: string;
  sousTitre: string;
};

/** « Orge d'hiver » → « orge-d-hiver » (paramètre d'URL lisible) ; `secours` (ID) si le nom manque. */
export function slugNom(nom: string | null, secours: string): string {
  if (!nom) return secours;
  return nom
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
