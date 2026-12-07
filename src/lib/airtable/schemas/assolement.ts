import { z } from "zod";
import { champ as c, definirTable } from "../lecture";

export const assolement = definirTable("assolement", {
  cle: c.texte(),
  campagne: c.lien(),
  champ: c.lien(),
  culture: c.lien(),
  surfaceHa: c.nombre(),
  surfacePacDuChampHa: c.recherche(z.number()),
  anneeDeRecolte: c.recherche(z.number()),
  synthese: c.lien(),
  livraisons: c.liens(),
  note: c.texte(),
});
