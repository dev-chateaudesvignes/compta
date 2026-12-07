import { TABLES } from "../fields";
import { champ as c, definirTable } from "../lecture";

const F = TABLES.ventes.fields;

/** Une vente, ou la part d'une aide PAC pour une culture. */
export const ventes = definirTable("ventes", {
  numero: c.nombre(),
  synthese: c.lien(),
  type: c.choix(F.type.choices),
  date: c.date(),
  quantiteNetteT: c.nombre(),
  montantBrutEur: c.nombre(),
  taxesEur: c.nombre(),
  cotisationsEur: c.nombre(),
  montantNetEur: c.nombre(),
  prixEurT: c.nombre(),
  numeroAidePac: c.texte(),
  note: c.texte(),
  cleImport: c.texte(),
});
