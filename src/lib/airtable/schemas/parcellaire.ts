import { TABLES } from "../fields";
import { champ as c, definirTable } from "../lecture";

const F = TABLES.parcellaire.fields;

export const parcellaire = definirTable("parcellaire", {
  section: c.texte(),
  lieuDit: c.choix(F.lieuDit.choices),
  commune: c.choix(F.commune.choices),
  surfacePacHa: c.nombre(),
  surfaceCadastreHa: c.nombre(),
  proprietaire: c.texte(),
  finDeBail: c.date(),
  nbChamps: c.nombre(),
  champs: c.liens(),
  note: c.texte(),
});
