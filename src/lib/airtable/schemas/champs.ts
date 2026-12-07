import { champ as c, definirTable } from "../lecture";

/** Un champ × une campagne. */
export const champs = definirTable("champs", {
  nom: c.texte(),
  campagne: c.lien(),
  surfacePacHa: c.nombre(),
  surfaceAssoleeHa: c.nombre(),
  ecartAssolementHa: c.nombre(),
  parcelles: c.liens(),
  assolement: c.liens(),
  nbAssolements: c.nombre(),
  livraisons: c.liens(),
  note: c.texte(),
  cleImport: c.texte(),
});
