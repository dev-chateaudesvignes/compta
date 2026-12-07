/**
 * Génère src/lib/airtable/fields.ts à partir du schéma Airtable (API meta).
 *
 *   npm run gen:fields
 *
 * - Lecture seule (schema.bases:read). Variables : AIRTABLE_TOKEN, AIRTABLE_BASE_ID (.env.local).
 * - Une clé lisible (camelCase, sans accents) par table et par champ ; l'app n'utilise que ces clés,
 *   le fichier fait le lien avec les IDs (qui ne changent pas quand on renomme un champ).
 * - Les champs « À SUPPRIMER – … » sont ignorés.
 * - Ne jamais modifier fields.ts à la main : relancer ce script.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { toKey } from "./to-key.ts";

type MetaField = {
  id: string;
  name: string;
  type: string;
  options?: {
    choices?: { name: string }[];
    linkedTableId?: string;
    result?: { type: string };
  };
};
type MetaTable = { id: string; name: string; primaryFieldId: string; fields: MetaField[] };

const SORTIE = resolve(import.meta.dirname, "../../src/lib/airtable/fields.ts");
const IGNORE = /^À SUPPRIMER/;

async function lireSchema(): Promise<MetaTable[]> {
  const token = process.env.AIRTABLE_TOKEN;
  const base = process.env.AIRTABLE_BASE_ID;
  if (!token || !base) throw new Error("AIRTABLE_TOKEN et AIRTABLE_BASE_ID requis (.env.local)");
  const res = await fetch(`https://api.airtable.com/v0/meta/bases/${base}/tables`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`API meta : HTTP ${res.status}`);
  return ((await res.json()) as { tables: MetaTable[] }).tables;
}

function generer(tables: MetaTable[]): string {
  const nomsTables = new Map(tables.map((t) => [t.id, t.name]));
  const clesTables = new Set<string>();
  const lignes: string[] = [];

  for (const t of tables) {
    const cleTable = toKey(t.name);
    if (clesTables.has(cleTable)) throw new Error(`Clé de table en double : ${cleTable}`);
    clesTables.add(cleTable);

    const clesChamps = new Set<string>();
    lignes.push(`  ${cleTable}: {`);
    lignes.push(`    id: ${JSON.stringify(t.id)},`);
    lignes.push(`    name: ${JSON.stringify(t.name)},`);
    lignes.push(`    fields: {`);
    for (const f of t.fields) {
      if (IGNORE.test(f.name)) continue;
      const cle = toKey(f.name);
      if (clesChamps.has(cle)) throw new Error(`Clé de champ en double dans ${t.name} : ${cle}`);
      clesChamps.add(cle);

      const parts = [
        `id: ${JSON.stringify(f.id)}`,
        `name: ${JSON.stringify(f.name)}`,
        `type: ${JSON.stringify(f.type)}`,
      ];
      if (f.id === t.primaryFieldId) parts.push("primary: true");
      if (f.options?.result?.type) parts.push(`result: ${JSON.stringify(f.options.result.type)}`);
      if (f.options?.linkedTableId) {
        parts.push(`linkedTable: ${JSON.stringify(nomsTables.get(f.options.linkedTableId) ?? f.options.linkedTableId)}`);
      }
      if (f.options?.choices) {
        parts.push(`choices: ${JSON.stringify(f.options.choices.map((c) => c.name))}`);
      }
      lignes.push(`      ${cle}: { ${parts.join(", ")} },`);
    }
    lignes.push(`    },`);
    lignes.push(`  },`);
  }

  return [
    "// FICHIER GÉNÉRÉ par scripts/airtable/gen-fields.mts — ne pas modifier à la main (npm run gen:fields).",
    `// Généré le ${new Date().toISOString().slice(0, 10)}.`,
    "",
    "export const TABLES = {",
    ...lignes,
    "} as const;",
    "",
    "export type TableKey = keyof typeof TABLES;",
    "",
  ].join("\n");
}

const tables = await lireSchema();
writeFileSync(SORTIE, generer(tables));
console.log(`${SORTIE} : ${tables.length} tables.`);
