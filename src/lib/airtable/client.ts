import "server-only";
/**
 * Client Airtable générique, côté serveur uniquement (CLAUDE.md §0.2, §5).
 * - Champs lus et écrits par ID (returnFieldsByFieldId), jamais par nom.
 * - Pagination, reprise sur 429 / 5xx avec attente croissante.
 * Aucune règle métier ici.
 */
import { logError } from "@/lib/logger";
import { baseAirtable } from "./base";
import { TABLES, type TableKey } from "./fields";
import { estIdAirtable } from "./id";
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
  if (!token) throw new AirtableError("AIRTABLE_TOKEN manquant");
  return { token, base: baseAirtable() };
}

const paquets = <T>(xs: readonly T[], taille: number) =>
  Array.from({ length: Math.ceil(xs.length / taille) }, (_, i) => xs.slice(i * taille, (i + 1) * taille));

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Lecture abandonnée par Next à la fin d'un pré-chargement : ni une panne, ni à relancer.
 * (`unstable_rethrow` de Next ferait ce tri, mais next/navigation ne se charge pas dans les scripts.)
 */
const interrompuParNext = (e: unknown) => (e as { digest?: unknown } | null)?.digest === "HANGING_PROMISE_REJECTION";

/**
 * `rejouable` = la requête peut être relancée sans risque après une coupure ou une erreur 5xx
 * (lecture, modification, suppression). Une CRÉATION ne l'est pas : si Airtable l'a déjà écrite
 * avant de répondre, la relancer ferait un doublon ; seul le 429 (rien d'écrit) est relancé.
 */
async function appeler(chemin: string, init: RequestInit, rejouable = true): Promise<unknown> {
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
      if (interrompuParNext(e)) throw e;
      if (essai >= ESSAIS || !rejouable) throw new AirtableError(`Réseau : ${(e as Error).message}`);
      await pause(500 * 2 ** essai);
      continue;
    }
    if (res.ok) return res.json();
    if ((res.status === 429 || (res.status >= 500 && rejouable)) && essai < ESSAIS) {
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
    if (!interrompuParNext(e)) logError("airtable.lister", e, { table });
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
  const invalide = ids.find((id) => !estIdAirtable(id));
  if (invalide !== undefined) throw new AirtableError(`ID d'enregistrement invalide : ${invalide}`);
  const uniques = [...new Set(ids)];
  const pages = await Promise.all(
    paquets(uniques, 100).map((p) =>
      listerBrut(table, { ...opts, formule: `OR(${p.map((id) => `RECORD_ID()='${id}'`).join(",")})` }),
    ),
  );
  return pages.flat();
}

// ---------- Écriture (champs par ID, valeurs déjà validées par le schéma d'écriture) ----------

/** Champs à écrire : ID de champ → valeur (null = vider le champ). */
export type ChampsEcrits = Record<string, unknown>;

/** Crée un enregistrement ; renvoie son ID. `typecast` jamais activé : une option inconnue est une erreur. */
export async function creerBrut(table: TableKey, champs: ChampsEcrits): Promise<string> {
  try {
    const r = (await appeler(
      TABLES[table].id,
      { method: "POST", body: JSON.stringify({ records: [{ fields: champs }], returnFieldsByFieldId: true }) },
      false,
    )) as { records: EnregistrementBrut[] };
    return r.records[0].id;
  } catch (e) {
    logError("airtable.creer", e, { table, champs: Object.keys(champs) });
    throw e;
  }
}

/** Met à jour les seuls champs fournis (PATCH). */
export async function modifierBrut(table: TableKey, id: string, champs: ChampsEcrits): Promise<void> {
  if (!estIdAirtable(id)) throw new AirtableError(`ID d'enregistrement invalide : ${id}`);
  if (Object.keys(champs).length === 0) return;
  try {
    await appeler(`${TABLES[table].id}/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ fields: champs, returnFieldsByFieldId: true }),
    });
  } catch (e) {
    logError("airtable.modifier", e, { table, id, champs: Object.keys(champs) });
    throw e;
  }
}

/** Supprime un enregistrement (déjà supprimé : 404, signalé à l'appelant). */
export async function supprimerBrut(table: TableKey, id: string): Promise<void> {
  if (!estIdAirtable(id)) throw new AirtableError(`ID d'enregistrement invalide : ${id}`);
  try {
    await appeler(`${TABLES[table].id}/${id}`, { method: "DELETE" });
  } catch (e) {
    logError("airtable.supprimer", e, { table, id });
    throw e;
  }
}

// ---------- Écriture par lots ----------

/** Enregistrements par requête d'écriture (limite Airtable). */
const PAR_LOT = 10;

/** Crée plusieurs enregistrements ; renvoie leurs IDs dans l'ordre. Chaque paquet de 10 est écrit en tout ou rien. */
export async function creerPlusieursBrut(table: TableKey, lignes: readonly ChampsEcrits[]): Promise<string[]> {
  const ids: string[] = [];
  try {
    for (const p of paquets(lignes, PAR_LOT)) {
      const r = (await appeler(
        TABLES[table].id,
        { method: "POST", body: JSON.stringify({ records: p.map((fields) => ({ fields })), returnFieldsByFieldId: true }) },
        false,
      )) as { records: EnregistrementBrut[] };
      ids.push(...r.records.map((x) => x.id));
    }
  } catch (e) {
    logError("airtable.creerPlusieurs", e, { table, nombre: lignes.length, dejaCrees: ids.length });
    throw e;
  }
  return ids;
}

/** Met à jour plusieurs enregistrements (seuls les champs fournis). */
export async function modifierPlusieursBrut(table: TableKey, lignes: readonly { id: string; champs: ChampsEcrits }[]): Promise<void> {
  const invalide = lignes.find((l) => !estIdAirtable(l.id));
  if (invalide) throw new AirtableError(`ID d'enregistrement invalide : ${invalide.id}`);
  try {
    for (const p of paquets(lignes, PAR_LOT)) {
      await appeler(TABLES[table].id, {
        method: "PATCH",
        body: JSON.stringify({ records: p.map((l) => ({ id: l.id, fields: l.champs })), returnFieldsByFieldId: true }),
      });
    }
  } catch (e) {
    logError("airtable.modifierPlusieurs", e, { table, nombre: lignes.length });
    throw e;
  }
}

/** Supprime plusieurs enregistrements. */
export async function supprimerPlusieursBrut(table: TableKey, ids: readonly string[]): Promise<void> {
  const invalide = ids.find((id) => !estIdAirtable(id));
  if (invalide) throw new AirtableError(`ID d'enregistrement invalide : ${invalide}`);
  try {
    for (const p of paquets(ids, PAR_LOT)) {
      await appeler(`${TABLES[table].id}?${p.map((id) => `records[]=${id}`).join("&")}`, { method: "DELETE" });
    }
  } catch (e) {
    logError("airtable.supprimerPlusieurs", e, { table, nombre: ids.length });
    throw e;
  }
}
