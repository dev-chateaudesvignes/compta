import "server-only";
/**
 * Base Airtable utilisée par l'app (lecture ET écriture), choisie par AIRTABLE_MODE (décision du 15/12/2026) :
 * - « normal » (ou absent) : base de travail, AIRTABLE_BASE_ID ;
 * - « test » : base de test, AIRTABLE_BASE_ID_TEST, avec le bandeau « MODE TEST » sur toutes les pages.
 * En cas de doute (mode inconnu, base de test absente ou égale à la base de travail) : erreur, jamais de repli
 * sur la base de travail.
 */
type Env = Readonly<Record<string, string | undefined>>;

export type Mode = "normal" | "test";

export function modeAirtable(env: Env = process.env): Mode {
  const mode = env.AIRTABLE_MODE?.trim().toLowerCase() || "normal";
  if (mode !== "normal" && mode !== "test") throw new Error("AIRTABLE_MODE doit valoir « normal » ou « test »");
  return mode;
}

export function baseAirtable(env: Env = process.env): string {
  if (modeAirtable(env) === "normal") {
    if (!env.AIRTABLE_BASE_ID) throw new Error("AIRTABLE_BASE_ID manquant");
    return env.AIRTABLE_BASE_ID;
  }
  if (!env.AIRTABLE_BASE_ID_TEST) throw new Error("Mode test : AIRTABLE_BASE_ID_TEST manquant");
  if (env.AIRTABLE_BASE_ID_TEST === env.AIRTABLE_BASE_ID) {
    throw new Error("Mode test : AIRTABLE_BASE_ID_TEST est la base de travail");
  }
  return env.AIRTABLE_BASE_ID_TEST;
}
