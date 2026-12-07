/**
 * Diagnostic en LECTURE SEULE : lit toutes les tables de la base configurée avec les schémas de l'app
 * et liste les enregistrements « à vérifier » (valeur qui ne colle pas au schéma).
 *
 *   npm run verifier:lecture
 *
 * À relancer après un changement fait à la main dans Airtable ou après un import.
 */
import { listerBrut } from "../../src/lib/airtable/client.ts";
import type { AVerifier, EnregistrementBrut } from "../../src/lib/airtable/lecture.ts";
import { SCHEMAS } from "../../src/lib/airtable/schemas/index.ts";

let total = 0;
for (const [table, def] of Object.entries(SCHEMAS)) {
  const bruts = await listerBrut(def.table, { champs: def.champsIds });
  const lire = def.lire as (b: EnregistrementBrut) => { id: string; aVerifier: AVerifier[] };
  const imparfaits = bruts.map(lire).filter((l) => l.aVerifier.length > 0);
  total += imparfaits.length;
  console.log(`${table.padEnd(14)} ${String(bruts.length).padStart(6)} lus, ${imparfaits.length} à vérifier`);
  for (const l of imparfaits.slice(0, 20)) {
    for (const a of l.aVerifier) console.log(`    ${l.id}  ${a.champ} = ${JSON.stringify(a.valeur)} (${a.raison})`);
  }
}
process.exit(total > 0 ? 1 : 0);
