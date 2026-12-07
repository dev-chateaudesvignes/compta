import "server-only";
/**
 * Client Airtable générique, côté serveur uniquement (CLAUDE.md §0.2, §5).
 * - Champs lus et écrits par ID (returnFieldsByFieldId), jamais par nom.
 * - Pagination, reprise sur 429 / 5xx avec attente croissante.
 * Aucune règle métier ici.
 */
import { logError } from "@/lib/logger";
import { TABLES, type TableKey } from "./fields";
import type { EnregistrementBrut } from "./lecture";

const API = "https://api.airtable.com/v0";
const ESSAIS = 5;

export class AirtableError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "AirtableError";
  }
}

function config(): { token: string; base: string } {
  const token = process.env.AIRTABLE_TOKEN;
  const base = process.env.AIRTABLE_BASE_ID;
  if (!token || !base) throw new AirtableError("AIRTABLE_TOKEN ou AIRTABLE_BASE_ID manquant");
  return { token, base };
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function appeler(chemin: string, init: RequestInit): Promise<unknown> {
  const { token, base } = config();
  const url = `${API}/${base}/${chemin}`;
  for (let essai = 1; ; essai++) {
    let res: Response;
    try {
      res = await fetch(url, {
        ...init,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        cache: "no-store",
      });
    } catch (e) {
      if (essai >= ESSAIS) throw new AirtableError(`Réseau : ${(e as Error).message}`);
      await pause(500 * 2 ** essai);
      continue;
    }
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status >= 500) && essai < ESSAIS) {
      await pause(res.status === 429 ? 30_000 / ESSAIS * essai : 500 * 2 ** essai);
      continue;
    }
    // Corps d'erreur Airtable : type + message, sans donnée sensible.
    const corps = await res.text().catch(() => "");
    throw new AirtableError(`HTTP ${res.status} ${corps.slice(0, 300)}`, res.status);
  }
}

export type OptionsListe = {
  /** IDs des champs à renvoyer (tous si absent). */
  champs?: string[];
  /** Formule de filtre Airtable (avec des IDs de champ : {fldXXX}). */
  formule?: string;
};

/** Tous les enregistrements d'une table (toutes les pages). */
export async function listerBrut(table: TableKey, opts: OptionsListe = {}): Promise<EnregistrementBrut[]> {
  const tableId = TABLES[table].id;
  const resultats: EnregistrementBrut[] = [];
  let offset: string | undefined;
  try {
    do {
      const corps = {
        returnFieldsByFieldId: true,
        pageSize: 100,
        ...(opts.champs && { fields: opts.champs }),
        ...(opts.formule && { filterByFormula: opts.formule }),
        ...(offset && { offset }),
      };
      const page = (await appeler(`${tableId}/listRecords`, {
        method: "POST",
        body: JSON.stringify(corps),
      })) as { records: EnregistrementBrut[]; offset?: string };
      resultats.push(...page.records);
      offset = page.offset;
    } while (offset);
  } catch (e) {
    logError("airtable.lister", e, { table });
    throw e;
  }
  return resultats;
}

/** Enregistrements désignés par leurs IDs (par paquets, pour garder des formules courtes). */
export async function listerParIds(
  table: TableKey,
  ids: readonly string[],
  opts: Omit<OptionsListe, "formule"> = {},
): Promise<EnregistrementBrut[]> {
  const invalide = ids.find((id) => !/^rec[A-Za-z0-9]{14}$/.test(id));
  if (invalide !== undefined) throw new AirtableError(`ID d'enregistrement invalide : ${invalide}`);
  const uniques = [...new Set(ids)];
  const paquets: string[][] = [];
  for (let i = 0; i < uniques.length; i += 100) paquets.push(uniques.slice(i, i + 100));
  const pages = await Promise.all(
    paquets.map((p) =>
      listerBrut(table, { ...opts, formule: `OR(${p.map((id) => `RECORD_ID()='${id}'`).join(",")})` }),
    ),
  );
  return pages.flat();
}
