import { z } from "zod";
import { TABLES } from "../fields";
import { champ as c, definirTable } from "../lecture";

const P = TABLES.produits.fields;

/** Un produit × une campagne. */
export const stockProduit = definirTable("stockProduit", {
  cle: c.texte(),
  produit: c.lien(),
  campagne: c.lien(),
  famille: c.recherche(z.enum(P.famille.choices)),
  unite: c.recherche(z.enum(P.unite.choices)),
  ouvertureQte: c.nombre(),
  ouvertureEur: c.nombre(),
  acheteQte: c.nombre(),
  acheteEur: c.nombre(),
  acheteAvecQuantiteEur: c.nombre(),
  prixMoyenPondereEurUnite: c.nombre(),
  disponibleQte: c.nombre(),
  disponibleEur: c.nombre(),
  utiliseQte: c.nombre(),
  utiliseEur: c.nombre(),
  stockAu3006Qte: c.nombre(),
  stockAu3006Eur: c.nombre(),
  stockAu3006AuPmpEur: c.nombre(),
  enStock: c.nombre(),
  dernierAchat: c.date(),
  achats: c.liens(),
  usages: c.liens(),
});
