import { champ as c, definirTable } from "../lecture";

/** Un bon de livraison. */
export const livraisons = definirTable("livraisons", {
  numeroBl: c.texte(),
  synthese: c.lien(),
  date: c.date(),
  assolement: c.lien(),
  poidsBrutKg: c.nombre(),
  impuretesPct: c.nombre(),
  poidsNetKg: c.nombre(),
  humiditePct: c.nombre(),
  poidsSpecifiqueKgHl: c.nombre(),
  proteinesPct: c.nombre(),
  germesPct: c.nombre(),
  calibragePct: c.nombre(),
  poidsCalibreKg: c.nombre(),
  orgettesKg: c.nombre(),
  variete: c.texte(),
  ergotPct: c.nombre(),
  grelePct: c.nombre(),
  observations: c.texte(),
});
