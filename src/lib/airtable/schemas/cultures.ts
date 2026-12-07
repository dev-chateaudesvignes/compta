import { TABLES } from "../fields";
import { champ as c, definirTable } from "../lecture";

const F = TABLES.cultures.fields;

export const cultures = definirTable("cultures", {
  nom: c.texte(),
  ordre: c.nombre(),
  couleur: c.texte(),
  affichee: c.caseACocher(),
  seLivre: c.caseACocher(),
  mesuresDeLivraison: c.choixMultiples(F.mesuresDeLivraison.choices),
  assolement: c.liens(),
  synthese: c.liens(),
});
