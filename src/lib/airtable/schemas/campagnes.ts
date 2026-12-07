import { TABLES } from "../fields";
import { champ as c, definirTable } from "../lecture";

const F = TABLES.campagnes.fields;

export const campagnes = definirTable("campagnes", {
  nom: c.texte(),
  statut: c.choix(F.statut.choices),
  dateDeDebut: c.date(),
  dateDeFin: c.date(),
  anneeDeRecolte: c.nombre(),
  surfaceChampsHa: c.nombre(),
  surfaceAssoleeHa: c.nombre(),
  ecartAssolementHa: c.nombre(),
  tonnageLivreT: c.nombre(),
  totalChiffreDaffairesEur: c.nombre(),
  totalIntrants: c.nombre(),
  totalPrestationsCultures: c.nombre(),
  totalFraisGeneraux: c.nombre(),
  bonusTsaMontantTotal: c.nombre(),
  bonusTsaNonReparti: c.nombre(),
  resultatCultures: c.nombre(),
  resultatAvantImpots: c.nombre(),
  stockDouvertureEur: c.nombre(),
  stockAu3006Eur: c.nombre(),
  nbProduitsEnStockAu3006: c.nombre(),
  champs: c.liens(),
  assolement: c.liens(),
  synthese: c.liens(),
  achats: c.liens(),
  stockProduit: c.liens(),
  budgets: c.liens(),
});
