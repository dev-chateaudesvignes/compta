import { TABLES } from "../fields";
import { champ as c, definirTable } from "../lecture";

const F = TABLES.achats.fields;

/** Une ligne de facture (en-tête répété). */
export const achats = definirTable("achats", {
  libelle: c.texte(),
  date: c.date(),
  fournisseur: c.texte(),
  numeroFacture: c.texte(),
  cleFacture: c.texte(),
  campagne: c.lien(),
  type: c.choix(F.type.choices),
  famille: c.choix(F.famille.choices),
  stockProduit: c.lien(),
  quantite: c.nombre(),
  montantProduitEur: c.nombre(),
  taxesEur: c.nombre(),
  montantTotal: c.nombre(),
  totalFactureEur: c.nombre(),
  destination: c.choix(F.destination.choices),
  reparti: c.nombre(),
  resteARepartir: c.nombre(),
  stockAu3006Qte: c.nombre(),
  stockAu3006Eur: c.nombre(),
  stockAu3006Texte: c.texte(),
  usages: c.liens(),
  note: c.texte(),
});
