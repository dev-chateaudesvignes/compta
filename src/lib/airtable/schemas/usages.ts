import { TABLES } from "../fields";
import { champ as c, definirTable } from "../lecture";

const F = TABLES.usages.fields;

/** La part d'un achat (ou d'une sortie de stock) affectée à UNE culture. */
export const usages = definirTable("usages", {
  numero: c.nombre(),
  synthese: c.lien(),
  sorte: c.choix(F.sorte.choices),
  famille: c.choix(F.famille.choices),
  montantEur: c.nombre(),
  achat: c.lien(),
  stockProduit: c.lien(),
  numeroSortie: c.texte(),
  quantite: c.nombre(),
  date: c.date(),
  mode: c.choix(F.mode.choices),
  note: c.texte(),
  cleImport: c.texte(),
});
