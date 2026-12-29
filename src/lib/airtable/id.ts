/** ID d'un enregistrement Airtable (« rec… »). Pur : utilisé aussi par les contrôles de saisie. */
import { z } from "zod";

const ID = /^rec[A-Za-z0-9]{14}$/;

export const idAirtable = z.string().regex(ID);
export const estIdAirtable = (x: unknown): x is string => typeof x === "string" && ID.test(x);

/** IDs de liens peut-être vides : les vides retirés, chacun une fois. */
export const idsPresents = (ids: readonly (string | null | undefined)[]) => [...new Set(ids.filter((x) => typeof x === "string" && x !== ""))] as string[];
