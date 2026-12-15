/**
 * Lecture TOLÉRANTE des enregistrements Airtable (CLAUDE.md §5).
 *
 * Une table = une définition (`definirTable`) : clé lisible → schéma Zod du champ.
 * À la lecture, un champ dont la valeur ne colle pas au schéma (option inconnue, erreur de formule,
 * deux liens au lieu d'un…) est retiré de l'objet et noté dans `aVerifier` : l'écran l'affiche
 * « à vérifier », il ne plante jamais. Un champ vide (absent de la réponse Airtable) est `undefined`
 * (ou `[]` / `false` pour les liens, listes et cases à cocher).
 *
 * Pur : ni réseau ni Next, testable directement.
 */
import { z } from "zod";
import { TABLES, type TableKey } from "./fields";

// ---------- Types de champ ----------

const recId = z.string().regex(/^rec[A-Za-z0-9]{14}$/);

export const champ = {
  texte: () => z.string().optional(),
  nombre: () => z.number().finite().optional(),
  date: () => z.iso.date().optional(),
  caseACocher: () =>
    z
      .boolean()
      .optional()
      .transform((v) => v === true),
  choix: <const T extends readonly [string, ...string[]]>(options: T) => z.enum(options).optional(),
  choixMultiples: <const T extends readonly [string, ...string[]]>(options: T) =>
    z
      .array(z.enum(options))
      .optional()
      .transform((v) => v ?? []),
  /** Lien vers plusieurs enregistrements. */
  liens: () =>
    z
      .array(recId)
      .optional()
      .transform((v) => v ?? []),
  /** Lien attendu vers UN enregistrement : renvoie son ID ; deux liens ou plus = « à vérifier ». */
  lien: () =>
    z
      .array(recId)
      .max(1, "plusieurs liens au lieu d'un")
      .optional()
      .transform((v) => v?.[0]),
  /** Lookup attendu à une seule valeur (ex. nom de la culture liée). */
  recherche: <T extends z.ZodType>(inner: T) =>
    z
      .array(inner)
      .max(1, "plusieurs valeurs au lieu d'une")
      .optional()
      .transform((v) => v?.[0] as z.output<T> | undefined),
  /** Lookup d'une case à cocher : Airtable renvoie [null] quand la case est décochée. */
  rechercheCase: () =>
    z
      .array(z.boolean().nullable())
      .max(1, "plusieurs valeurs au lieu d'une")
      .optional()
      .transform((v) => v?.[0] === true),
  /** Lookup à plusieurs valeurs. */
  recherches: <T extends z.ZodType>(inner: T) =>
    z
      .array(inner)
      .optional()
      .transform((v) => (v ?? []) as z.output<T>[]),
};

// ---------- Définition d'une table ----------

export type ChampKey<K extends TableKey> = keyof (typeof TABLES)[K]["fields"] & string;

/** `cle` = clé lisible (code), `champ` = nom Airtable (pour les humains). */
export type AVerifier = { cle: string; champ: string; valeur: unknown; raison: string };

export type EnregistrementBrut = { id: string; createdTime?: string; fields: Record<string, unknown> };

type Forme<K extends TableKey> = { [F in ChampKey<K>]?: z.ZodType };

export type Lu<S extends z.ZodRawShape> = z.output<z.ZodObject<S>> & {
  id: string;
  /** Création dans Airtable (ISO) : reconnaître ce qu'un essai interrompu vient d'écrire. */
  creeLe?: string;
  aVerifier: AVerifier[];
};

export type DefinitionTable<K extends TableKey, S extends z.ZodRawShape> = {
  table: K;
  schema: z.ZodObject<S>;
  /** IDs des champs lus (pour ne demander qu'eux à l'API). */
  champsIds: string[];
  lire: (brut: EnregistrementBrut) => Lu<S>;
};

export function definirTable<K extends TableKey, S extends Forme<K> & z.ZodRawShape>(
  table: K,
  // Refuse à la compilation une clé qui n'existe pas dans fields.ts.
  forme: S & Record<Exclude<keyof S, ChampKey<K>>, never>,
): DefinitionTable<K, S> {
  const schema = z.object(forme);
  const champs = TABLES[table].fields as Record<string, { id: string; name: string }>;
  const cles = Object.keys(forme);

  return {
    table,
    schema,
    champsIds: cles.map((c) => champs[c].id),
    lire(brut) {
      const donnees: Record<string, unknown> = {};
      for (const c of cles) {
        const id = champs[c].id;
        if (id in brut.fields) donnees[c] = brut.fields[id];
      }

      const aVerifier: AVerifier[] = [];
      let res = schema.safeParse(donnees);
      if (!res.success) {
        for (const issue of res.error.issues) {
          const c = String(issue.path[0]);
          if (aVerifier.some((a) => a.cle === c)) continue;
          aVerifier.push({ cle: c, champ: champs[c]?.name ?? c, valeur: donnees[c], raison: issue.message });
          delete donnees[c];
        }
        res = schema.safeParse(donnees);
        // Tous les champs sont facultatifs : sans les valeurs fautives, la lecture passe forcément.
        if (!res.success) throw new Error(`Lecture ${table} ${brut.id} : ${res.error.message}`);
      }
      return { ...res.data, id: brut.id, ...(brut.createdTime && { creeLe: brut.createdTime }), aVerifier } as Lu<S>;
    },
  };
}
