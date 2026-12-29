import "server-only";
import type { ChampsEcrits } from "@/lib/airtable/client";

const egal = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Seuls les champs à écrire (par ID) : ceux qui changent, et ceux dont la valeur lue est « à vérifier ».
 * `table` : `TABLES.<table>.fields` ; `lu` : l'enregistrement en base ; `avant` : ses valeurs, dans la forme écrite.
 */
export function champsChanges(
  table: Readonly<Record<string, { id: string }>>,
  lu: { aVerifier: readonly { cle: string }[] },
  avant: ChampsEcrits,
  apres: ChampsEcrits,
): ChampsEcrits {
  const aVerifier = new Set(lu.aVerifier.map((x) => table[x.cle]?.id));
  return Object.fromEntries(Object.entries(apres).filter(([id, v]) => aVerifier.has(id) || !egal(avant[id], v)));
}
