"use server";
/**
 * Écritures de l'écran Admin. Chaque action vérifie la session, relit la base et refait les contrôles avant d'écrire
 * (src/lib/calculs/admin.ts, src/lib/formulaires/admin.ts, src/lib/donnees/formulaire-admin.ts).
 */
import { z } from "zod";
import { exigerSession } from "@/lib/auth/session";
import {
  bandeauErreursAdmin,
  erreursChamp,
  erreursParcelle,
  parcelleAEcrire,
  suppressionChamp,
  suppressionParcelle,
  surfaceProposee,
  surfaceRetenue,
  type CaseChamp,
  type CaseParcelle,
} from "@/lib/calculs/admin";
import { chargerCampagnes, slugCampagne } from "@/lib/donnees/campagnes";
import {
  creerChamp,
  creerCulture,
  creerParcelle,
  Disparu,
  enregistrerAssolement,
  lireAssolement,
  lireChamps,
  lireCultures,
  lireParcelles,
  modifierChamp,
  modifierCulture,
  modifierParcelle,
  OPTIONS_PARCELLE,
  supprimerChamp,
  supprimerParcelle,
} from "@/lib/donnees/formulaire-admin";
import {
  erreurNouvelleCulture,
  erreursOptionsParcelle,
  mesuresDansLOrdre,
  saisieAssolementSchema,
  saisieChampSchema,
  saisieCultureSchema,
  saisieParcelleSchema,
  validerAssolement,
} from "@/lib/formulaires/admin";
import { MESURES_LIVRAISON } from "@/lib/calculs/admin";
import { logError } from "@/lib/logger";

const MSG_PANNE = "L'enregistrement n'a pas marché, rien n'a été changé. Réessayez dans un moment.";
const MSG_DISPARU = "Cet enregistrement n'existe plus : il a peut-être été supprimé.";
const ha = (x: number | null) => (x === null ? "—" : `${x.toLocaleString("fr-FR", { maximumFractionDigits: 4 })} ha`);
const ID = z.string().regex(/^rec[A-Za-z0-9]{14}$/);

export type Recap = { k: string; v: string }[];
export type ResultatFormulaire<C extends string> =
  | { ok: true; recap: Recap }
  | { ok: false; erreurs: Partial<Record<C, string>>; bandeau: string };
export type ResultatSimple = { ok: true } | { ok: false; message: string };

// ---------- Parcelle ----------

export async function enregistrerParcelleAction(brut: { id?: string; saisie: z.input<typeof saisieParcelleSchema> }): Promise<ResultatFormulaire<CaseParcelle>> {
  await exigerSession();
  const e = z.strictObject({ id: ID.optional(), saisie: saisieParcelleSchema }).safeParse(brut);
  if (!e.success) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
  const { id, saisie } = e.data;
  try {
    const parcelles = await lireParcelles();
    if (id && !parcelles.some((p) => p.id === id)) return { ok: false, erreurs: {}, bandeau: MSG_DISPARU };
    const erreurs = { ...erreursParcelle(saisie, parcelles, id), ...erreursOptionsParcelle(saisie, OPTIONS_PARCELLE) };
    const n = Object.keys(erreurs).length;
    if (n) return { ok: false, erreurs, bandeau: bandeauErreursAdmin(n)! };
    const v = parcelleAEcrire(saisie);
    if (id) await modifierParcelle(id, v);
    else await creerParcelle(v);
    return {
      ok: true,
      recap: [
        { k: "Lieu-dit", v: v.lieuDit },
        { k: "Section", v: v.section },
        { k: "Commune", v: v.commune },
        { k: "Surface PAC", v: ha(v.surfacePacHa) },
        { k: "Surface cadastre", v: ha(v.surfaceCadastreHa) },
      ],
    };
  } catch (err) {
    if (err instanceof Disparu) return { ok: false, erreurs: {}, bandeau: MSG_DISPARU };
    logError("admin.parcelle", err, { id });
    return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
  }
}

export async function supprimerParcelleAction(id: string): Promise<ResultatSimple> {
  await exigerSession();
  if (!ID.safeParse(id).success) return { ok: false, message: MSG_PANNE };
  try {
    const p = (await lireParcelles()).find((x) => x.id === id);
    if (!p) return { ok: false, message: MSG_DISPARU };
    const s = suppressionParcelle(p);
    if (!s.possible) return { ok: false, message: `Suppression impossible : ${s.raison}.` };
    await supprimerParcelle(id);
    return { ok: true };
  } catch (err) {
    logError("admin.parcelle.supprimer", err, { id });
    return { ok: false, message: MSG_PANNE };
  }
}

// ---------- Champ ----------

export async function enregistrerChampAction(brut: {
  id?: string;
  campagne: string;
  saisie: z.input<typeof saisieChampSchema>;
}): Promise<ResultatFormulaire<CaseChamp>> {
  await exigerSession();
  const e = z.strictObject({ id: ID.optional(), campagne: z.string().max(40), saisie: saisieChampSchema }).safeParse(brut);
  if (!e.success) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
  const { id, saisie } = e.data;
  try {
    const [toutes, champs, parcelles] = await Promise.all([chargerCampagnes(), lireChamps(), lireParcelles()]);
    const actuel = id ? champs.find((c) => c.id === id) : undefined;
    if (id && !actuel) return { ok: false, erreurs: {}, bandeau: MSG_DISPARU };
    // Campagne : celle du champ (Modifier), sinon celle de la page.
    const campagne = actuel ? toutes.find((c) => c.id === actuel.campagne) : toutes.find((c) => c.nom && slugCampagne(c.nom) === e.data.campagne);
    if (!campagne) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
    const ctx = { parcelles, champs, campagneId: campagne.id, champId: id };
    const choisies = saisie.parcelles.filter((p) => parcelles.some((x) => x.id === p));
    const proposee = surfaceProposee(ctx, choisies);
    const s = { ...saisie, parcelles: choisies, campagnes: [campagne.id] };
    const erreurs = erreursChamp(s, { ...ctx, campagnes: toutes }, proposee);
    const n = Object.keys(erreurs).length;
    if (n) return { ok: false, erreurs, bandeau: bandeauErreursAdmin(n)! };
    const v = { nom: saisie.nom.trim(), parcelles: choisies, surfacePacHa: surfaceRetenue(s, proposee)! };
    if (id) await modifierChamp(id, v, campagne.anneeDeRecolte);
    else await creerChamp(campagne, v);
    const sections = choisies.map((p) => parcelles.find((x) => x.id === p)?.section ?? "").join(", ");
    return {
      ok: true,
      recap: [
        { k: "Champ", v: v.nom },
        { k: "Parcelles", v: sections || "—" },
        { k: "Campagne", v: campagne.nom ?? "" },
        { k: "Surface PAC", v: ha(v.surfacePacHa) },
      ],
    };
  } catch (err) {
    if (err instanceof Disparu) return { ok: false, erreurs: {}, bandeau: MSG_DISPARU };
    logError("admin.champ", err, { id });
    return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
  }
}

export async function supprimerChampAction(id: string): Promise<ResultatSimple> {
  await exigerSession();
  if (!ID.safeParse(id).success) return { ok: false, message: MSG_PANNE };
  try {
    const c = (await lireChamps()).find((x) => x.id === id);
    if (!c) return { ok: false, message: MSG_DISPARU };
    const s = suppressionChamp(c);
    if (!s.possible) return { ok: false, message: `Suppression impossible : ${s.raison}.` };
    await supprimerChamp(id);
    return { ok: true };
  } catch (err) {
    logError("admin.champ.supprimer", err, { id });
    return { ok: false, message: MSG_PANNE };
  }
}

// ---------- Assolement ----------

/** `ids` : ligne enregistrée de chaque ligne envoyée, dans l'ordre. */
export type ResultatAssolementAction = { ok: true; ids: string[] } | { ok: false; erreurs: string[][]; bandeau: string };

export async function enregistrerAssolementAction(brut: {
  campagne: string;
  lignes: z.input<typeof saisieAssolementSchema>;
  /** Lignes affichées au départ (une ligne ajoutée entre-temps ailleurs ne doit pas être supprimée). */
  affichees: string[];
}): Promise<ResultatAssolementAction> {
  await exigerSession();
  const e = z.strictObject({ campagne: z.string().max(40), lignes: saisieAssolementSchema, affichees: z.array(ID).max(300) }).safeParse(brut);
  if (!e.success) return { ok: false, erreurs: [], bandeau: MSG_PANNE };
  try {
    const toutes = await chargerCampagnes();
    const campagne = toutes.find((c) => c.nom && slugCampagne(c.nom) === e.data.campagne);
    if (!campagne || campagne.anneeDeRecolte === undefined) return { ok: false, erreurs: [], bandeau: MSG_PANNE };
    const [champs, cultures, existantes] = await Promise.all([lireChamps(), lireCultures(), lireAssolement(campagne)]);
    const champsCampagne = champs
      .filter((c) => c.campagne === campagne.id)
      .map((c) => ({ id: c.id, nom: { valeur: c.nom ?? null, aVerifier: false }, surfacePacHa: { valeur: c.surfacePacHa ?? null, aVerifier: false } }));
    const r = validerAssolement(e.data.lignes, { champs: champsCampagne, cultures: new Set(cultures.map((c) => c.id)), existantes, affichees: e.data.affichees });
    if (!r.ok) return r;
    return { ok: true, ids: await enregistrerAssolement(campagne, r.lignes, e.data.affichees) };
  } catch (err) {
    logError("admin.assolement", err, { campagne: e.data.campagne });
    return {
      ok: false,
      erreurs: [],
      bandeau: "L'enregistrement s'est arrêté en route. Cliquez de nouveau sur « Enregistrer l'assolement » pour le terminer.",
    };
  }
}

// ---------- Cultures ----------

export type ResultatCulture = { ok: true } | { ok: false; erreurNom?: string; message: string };

export async function creerCultureAction(brut: z.input<typeof saisieCultureSchema>): Promise<ResultatCulture> {
  await exigerSession();
  const e = saisieCultureSchema.safeParse(brut);
  if (!e.success) return { ok: false, message: MSG_PANNE };
  try {
    const erreurNom = erreurNouvelleCulture(e.data, await lireCultures());
    if (erreurNom) return { ok: false, erreurNom, message: bandeauErreursAdmin(1)! };
    await creerCulture({ ...e.data, mesures: mesuresDansLOrdre(e.data.mesures) });
    return { ok: true };
  } catch (err) {
    logError("admin.culture", err);
    return { ok: false, message: MSG_PANNE };
  }
}

export async function modifierCultureAction(brut: { id: string; affichee?: boolean; mesures?: string[] }): Promise<ResultatSimple> {
  await exigerSession();
  const e = z
    .strictObject({ id: ID, affichee: z.boolean().optional(), mesures: z.array(z.enum(MESURES_LIVRAISON as [string, ...string[]])).max(20).optional() })
    .safeParse(brut);
  if (!e.success) return { ok: false, message: MSG_PANNE };
  try {
    const c = (await lireCultures()).find((x) => x.id === e.data.id);
    if (!c) return { ok: false, message: MSG_DISPARU };
    // Une culture qui ne se livre pas (Jachère) n'a pas de mesures de livraison.
    if (e.data.mesures && c.seLivre === false) return { ok: false, message: MSG_PANNE };
    await modifierCulture(e.data.id, { affichee: e.data.affichee, mesures: e.data.mesures && mesuresDansLOrdre(e.data.mesures) });
    return { ok: true };
  } catch (err) {
    logError("admin.culture.modifier", err, { id: e.data.id });
    return { ok: false, message: MSG_PANNE };
  }
}

