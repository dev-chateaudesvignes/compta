import "server-only";
/**
 * Accès en lecture typé : client générique + schéma tolérant de la table.
 * Les enregistrements imparfaits sont gardés (avec `aVerifier`) et signalés dans les logs.
 */
import type { z } from "zod";
import { logWarn } from "@/lib/logger";
import { listerBrut, listerParIds } from "./client";
import type { TableKey } from "./fields";
import type { DefinitionTable, EnregistrementBrut, Lu } from "./lecture";

function lireTout<K extends TableKey, S extends z.ZodRawShape>(
  def: DefinitionTable<K, S>,
  bruts: EnregistrementBrut[],
): Lu<S>[] {
  const lus = bruts.map(def.lire);
  const imparfaits = lus.filter((l) => l.aVerifier.length > 0);
  if (imparfaits.length > 0) {
    logWarn("airtable.a_verifier", {
      table: def.table,
      nombre: imparfaits.length,
      // IDs et noms de champs seulement : pas de valeurs (données client) dans les logs.
      exemples: imparfaits.slice(0, 10).map((l) => ({ id: l.id, champs: l.aVerifier.map((a) => a.champ) })),
    });
  }
  return lus;
}

/** Toute la table (filtre facultatif : formule Airtable écrite avec des IDs de champ). */
export async function lire<K extends TableKey, S extends z.ZodRawShape>(
  def: DefinitionTable<K, S>,
  formule?: string,
): Promise<Lu<S>[]> {
  return lireTout(def, await listerBrut(def.table, { champs: def.champsIds, formule }));
}

/** Les enregistrements liés : ex. `lireParIds(synthese, campagne.synthese)`. */
export async function lireParIds<K extends TableKey, S extends z.ZodRawShape>(
  def: DefinitionTable<K, S>,
  ids: readonly string[],
): Promise<Lu<S>[]> {
  if (ids.length === 0) return [];
  return lireTout(def, await listerParIds(def.table, ids, { champs: def.champsIds }));
}

// Formules pour `lire` (`champ` : ID du champ).
export const formuleEgal = (champ: string, valeur: string) => `{${champ}}=${JSON.stringify(valeur)}`;
export const formulePrefixe = (champ: string, prefixe: string) => `LEFT({${champ}}, ${prefixe.length})=${JSON.stringify(prefixe)}`;
