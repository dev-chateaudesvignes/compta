import { TABLES } from "../fields";
import { champ as c, definirTable } from "../lecture";

const F = TABLES.budgetValeurs.fields;

/** Un budget prévisionnel = un onglet de la Synthèse. */
export const budgets = definirTable("budgets", {
  nom: c.texte(),
  campagne: c.lien(),
  dateDeCreation: c.date(),
  budgetValeurs: c.liens(),
});

/** Une valeur tapée : budget × culture × poste. */
export const budgetValeurs = definirTable("budgetValeurs", {
  cle: c.texte(),
  budget: c.lien(),
  synthese: c.lien(),
  poste: c.choix(F.poste.choices),
  valeur: c.nombre(),
});
