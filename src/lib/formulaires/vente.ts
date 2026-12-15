/**
 * Formulaires Vente et Aide PAC (maquettes NouvelleVente / ModifierVente / NouvelleAidePAC / ModifierAidePAC) :
 * lecture de la saisie, contrôles, valeurs à écrire. Pur (ni React ni Airtable) : testé dans vente.test.ts.
 * Calculs d'affichage repris de src/lib/calculs/ventes.ts (montant net, répartition au prorata, messages).
 */
import { z } from "zod";
import { dateDansUneCampagne, dateValide, MESSAGE_DATE_HORS_CAMPAGNES, type CampagneDatee } from "@/lib/calculs/dates";
import { lireNombreFr, messagePoint } from "@/lib/calculs/livraisons";
import {
  bandeauErreursAidePac,
  bandeauErreursVente,
  erreursVente,
  MESSAGES_VENTE,
  repartirAidePac,
  TYPES_FORMULAIRE_VENTE,
  type TypeFormulaireVente,
} from "@/lib/calculs/ventes";

const recId = z.string().regex(/^rec[A-Za-z0-9]{14}$/);
const nb = z.number().finite();

export const MESSAGES = {
  ...MESSAGES_VENTE,
  illisible: "Tapez un nombre, par exemple 1 234,56.",
  negatif: "La quantité ne peut pas être négative.",
  dateInvalide: "Cette date n'existe pas.",
  taxesTropGrandes: "Les taxes sont plus grandes que la vente.",
  partNegative: "Une part ne peut pas être négative.",
  partPositive: "Une part ne peut pas être positive.",
  culture: "Choisissez la culture.",
  type: "Choisissez ce que vous vendez.",
  montantAide: "Le montant ne peut pas être vide ou à 0.",
} as const;

const texte = (s: string | undefined) => (s ?? "").trim();

const cts = (x: number) => Math.round(x * 100);
const illisible = (t: string | undefined) => messagePoint(t) ?? MESSAGES.illisible;

/** Campagnes de la base : une date n'est acceptée que dans l'une d'elles, sauf la date déjà enregistrée. */
type ContexteDate = { campagnes?: readonly CampagneDatee[]; dateActuelle?: string };
function erreurDate(date: string, { campagnes, dateActuelle }: ContexteDate): string | null {
  if (!date) return null;
  if (!dateValide(date)) return MESSAGES.dateInvalide;
  return campagnes && date !== dateActuelle && !dateDansUneCampagne(campagnes, date) ? MESSAGE_DATE_HORS_CAMPAGNES : null;
}

/** Nombre facultatif : vide → null ; illisible → erreur. */
function nombre(s: string | undefined): { v: number | null; illisible: boolean } {
  const t = texte(s);
  if (!t) return { v: null, illisible: false };
  const v = lireNombreFr(t);
  return v === null ? { v: null, illisible: true } : { v, illisible: false };
}

// ---------- Vente ----------

export type SaisieVenteBrute = Partial<
  Record<"type" | "date" | "syntheseId" | "quantiteT" | "montantBrutEur" | "taxesEur" | "cotisationsEur", string>
>;

/** Culture proposée : ligne Synthèse de la campagne ; `seLivre: false` = pas de vente de grain (Jachère). */
export type CultureVente = { syntheseId: string; seLivre: boolean };

export const venteEcrite = z.strictObject({
  syntheseId: recId,
  type: z.enum(TYPES_FORMULAIRE_VENTE),
  date: z.iso.date(),
  /** null hors grain (efface une quantité restée d'un autre type). */
  quantiteNetteT: nb.positive().nullable(),
  montantBrutEur: nb.refine((v) => v !== 0),
  taxesEur: nb.nullable(),
  cotisationsEur: nb.nullable(),
});
export type VenteEcrite = z.infer<typeof venteEcrite>;

export type ErreursVente = Partial<Record<keyof SaisieVenteBrute, string>>;
export type ResultatVente = { ok: true; valeurs: VenteEcrite } | { ok: false; erreurs: ErreursVente; bandeau: string };

/**
 * `quantiteFacultative` : vente de grain déjà enregistrée SANS quantité (ajustement d'import, ristourne) que l'on
 * modifie : elle peut rester sans quantité (décision « Formulaires Vente et Aide PAC », 14/12).
 */
export function validerVente(
  s: SaisieVenteBrute,
  cultures: readonly CultureVente[],
  { quantiteFacultative = false, ...ctx }: { quantiteFacultative?: boolean } & ContexteDate = {},
): ResultatVente {
  const erreurs: ErreursVente = {};
  const type = TYPES_FORMULAIRE_VENTE.find((t) => t === s.type) as TypeFormulaireVente | undefined;
  if (!type) return { ok: false, erreurs: { type: MESSAGES.type }, bandeau: "1 case est à corriger : voyez la case en rouge." };
  const grain = type === "Vente de grain";

  const culture = cultures.find((c) => c.syntheseId === s.syntheseId);
  if (!culture || (grain && !culture.seLivre)) erreurs.syntheseId = MESSAGES.culture;

  const q = nombre(s.quantiteT);
  const brut = nombre(s.montantBrutEur);
  const taxes = nombre(s.taxesEur);
  const cot = nombre(s.cotisationsEur);
  const date = texte(s.date);

  // Obligatoires de la maquette (vide ou à 0).
  for (const e of erreursVente({ type, date: date || null, quantiteT: q.v, montantBrutEur: brut.v === null ? null : cts(brut.v) / 100 })) {
    if (e === "quantiteT" && quantiteFacultative && q.v === null && !q.illisible) continue;
    erreurs[e] = MESSAGES[e];
  }
  const ed = erreurDate(date, ctx);
  if (ed) erreurs.date = ed;
  if (grain && q.illisible) erreurs.quantiteT = illisible(s.quantiteT);
  else if (grain && q.v !== null && q.v < 0) erreurs.quantiteT = MESSAGES.negatif;
  if (brut.illisible) erreurs.montantBrutEur = illisible(s.montantBrutEur);
  if (taxes.illisible) erreurs.taxesEur = illisible(s.taxesEur);
  if (cot.illisible) erreurs.cotisationsEur = illisible(s.cotisationsEur);
  // Vente positive seulement : un ajustement négatif garde ses taxes.
  if (brut.v && brut.v > 0 && !taxes.illisible && !cot.illisible && cts((taxes.v ?? 0) + (cot.v ?? 0)) > cts(brut.v))
    erreurs[taxes.v ? "taxesEur" : "cotisationsEur"] = MESSAGES.taxesTropGrandes;

  const n = Object.keys(erreurs).length;
  if (n > 0) {
    const obligatoires = new Set<string>(Object.values(MESSAGES_VENTE));
    const bandeau = Object.values(erreurs).every((m) => m && obligatoires.has(m))
      ? (bandeauErreursVente(Object.keys(erreurs) as ("date" | "quantiteT" | "montantBrutEur")[]) ?? "")
      : n > 1
        ? `${n} cases sont à corriger : voyez les cases en rouge.`
        : "1 case est à corriger : voyez la case en rouge.";
    return { ok: false, erreurs, bandeau };
  }

  return {
    ok: true,
    valeurs: venteEcrite.parse({
      syntheseId: s.syntheseId,
      type,
      date,
      quantiteNetteT: grain ? q.v : null,
      montantBrutEur: brut.v,
      taxesEur: taxes.v,
      cotisationsEur: cot.v,
    }),
  };
}

// ---------- Aide PAC ----------

export type SaisieAidePacBrute = {
  date?: string;
  montantEur?: string;
  /** Montants tapés par ligne Synthèse (vide = part proposée au prorata). */
  parts?: Record<string, string>;
};

export type CultureAide = { syntheseId: string; surfaceHa: number | null };

export type AidePacEcrite = {
  date: string | null;
  montantEur: number;
  /** Part retenue par ligne Synthèse (toutes les cultures de la répartition, 0 compris). */
  parts: { syntheseId: string; montantEur: number }[];
};

export type ErreursAidePac = { date?: string; montantEur?: string; reste?: string; parts?: Record<string, string> };
export type ResultatAidePac = { ok: true; valeurs: AidePacEcrite } | { ok: false; erreurs: ErreursAidePac; bandeau: string };

export function validerAidePac(s: SaisieAidePacBrute, cultures: readonly CultureAide[], ctx: ContexteDate = {}): ResultatAidePac {
  const erreurs: ErreursAidePac = {};
  const date = texte(s.date);
  const ed = erreurDate(date, ctx);
  if (ed) erreurs.date = ed;

  const montant = nombre(s.montantEur);
  if (montant.illisible) erreurs.montantEur = illisible(s.montantEur);

  const saisies: Record<string, number | null> = {};
  for (const c of cultures) {
    const p = nombre(s.parts?.[c.syntheseId]);
    if (p.illisible) (erreurs.parts ??= {})[c.syntheseId] = illisible(s.parts?.[c.syntheseId]);
    else if (p.v && montant.v && p.v * montant.v < 0)
      (erreurs.parts ??= {})[c.syntheseId] = montant.v > 0 ? MESSAGES.partNegative : MESSAGES.partPositive;
    saisies[c.syntheseId] = p.v;
  }

  const r = repartirAidePac({ montantEur: montant.v, cultures, saisies });
  if (!erreurs.montantEur && r.erreurs.includes("montant")) erreurs.montantEur = MESSAGES.montantAide;

  const nbCases = (erreurs.date ? 1 : 0) + (erreurs.montantEur ? 1 : 0) + Object.keys(erreurs.parts ?? {}).length;
  if (nbCases > 0) {
    const bandeau =
      nbCases === 1 && erreurs.montantEur === MESSAGES.montantAide
        ? (bandeauErreursAidePac(r) ?? "")
        : nbCases > 1
          ? `${nbCases} cases sont à corriger : voyez les cases en rouge.`
          : "1 case est à corriger : voyez la case en rouge.";
    return { ok: false, erreurs, bandeau };
  }
  if (r.erreurs.includes("reste")) {
    return { ok: false, erreurs: { reste: "reste" }, bandeau: bandeauErreursAidePac(r) ?? "" };
  }
  return {
    ok: true,
    valeurs: {
      date: date || null,
      montantEur: montant.v!,
      parts: r.parts.map((p) => ({ syntheseId: p.syntheseId, montantEur: p.retenueEur })),
    },
  };
}

/** Parts existantes d'une aide PAC (ventes) : id, ligne Synthèse, montant, date. */
export type PartExistante = { id: string; syntheseId?: string; montantEur?: number; date?: string };

export type PlanAidePac = {
  creer: { syntheseId: string; montantEur: number }[];
  modifier: { id: string; syntheseId: string; montantEur: number }[];
  supprimer: string[];
};

/**
 * Ce qu'il faut écrire pour passer des parts existantes à la répartition voulue. Rejouable : relancé après une
 * coupure, il ne fait que ce qui reste à faire (une part par culture ; part à 0 = pas d'enregistrement).
 * Les parts liées à une ligne hors de la répartition ne sont pas touchées (sauf suppression de toute l'aide).
 */
export function planAidePac(existantes: readonly PartExistante[], voulu: AidePacEcrite): PlanAidePac {
  const plan: PlanAidePac = { creer: [], modifier: [], supprimer: [] };
  const cts = (x: number | undefined) => Math.round((x ?? 0) * 100);
  for (const p of voulu.parts) {
    const ici = existantes.filter((e) => e.syntheseId === p.syntheseId);
    const [garde, ...doublons] = ici;
    plan.supprimer.push(...doublons.map((d) => d.id));
    if (cts(p.montantEur) === 0) {
      if (garde) plan.supprimer.push(garde.id);
    } else if (!garde) {
      plan.creer.push(p);
    } else if (cts(garde.montantEur) !== cts(p.montantEur) || (garde.date ?? null) !== voulu.date) {
      plan.modifier.push({ id: garde.id, ...p });
    }
  }
  return plan;
}
