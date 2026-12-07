import { TABLES } from "../fields";
import { champ as c, definirTable } from "../lecture";

const F = TABLES.produits.fields;

/** Catalogue des intrants (toutes campagnes). */
export const produits = definirTable("produits", {
  nom: c.texte(),
  famille: c.choix(F.famille.choices),
  unite: c.choix(F.unite.choices),
  stockProduit: c.liens(),
  note: c.texte(),
});
