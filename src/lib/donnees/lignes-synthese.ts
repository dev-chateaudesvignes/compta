import "server-only";
import { creerPlusieursBrut } from "@/lib/airtable/client";
import { TABLES } from "@/lib/airtable/fields";
import type { LigneSynthese } from "@/lib/airtable/schemas";

const F = TABLES.synthese.fields;

/** Ligne Synthèse de chaque culture de la campagne ; celles qui manquent sont créées (Clé « <Culture>-<Année> »). */
export async function completerSynthese(o: {
  campagneId: string;
  annee: number;
  existantes: readonly LigneSynthese[];
  cultures: readonly string[];
  nomCulture: ReadonlyMap<string, string>;
}): Promise<Map<string, string>> {
  const syntheseDe = new Map(o.existantes.flatMap((s) => (s.culture ? [[s.culture, s.id] as const] : [])));
  const manquantes = o.cultures.filter((c) => !syntheseDe.has(c));
  const creees = await creerPlusieursBrut(
    "synthese",
    manquantes.map((c) => ({ [F.cle.id]: `${o.nomCulture.get(c)}-${o.annee}`, [F.campagne.id]: [o.campagneId], [F.culture.id]: [c] })),
  );
  manquantes.forEach((c, i) => syntheseDe.set(c, creees[i]));
  return syntheseDe;
}
