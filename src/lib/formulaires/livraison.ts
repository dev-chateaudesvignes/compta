/**
 * Formulaire Nouvelle / Modifier livraison (maquette NouvelleLivraison.dc.html) : lecture de la saisie,
 * contrôles, valeurs retenues. Pur (ni React ni Airtable) : testé dans livraison.test.ts.
 *
 * Règles (decisions.md « Livraisons » 27/11, « Erreurs de saisie » 27/11, « Formulaire Livraison » 14/12) :
 * - obligatoires : date, n° BL, poids brut ≠ 0, poids net ≠ 0 (le poids net proposé compte comme rempli) ;
 * - seuls les champs affichés pour la culture sont lus et écrits (les autres ne sont jamais touchés) ;
 * - poids net, poids calibré et orgettes vides = valeur proposée (celle affichée en gris) ;
 * - nombres à la française ; illisible, négatif, ou pourcentage > 100 : case en rouge.
 */
import { z } from "zod";
import { dateDansUneCampagne, dateValide, MESSAGE_DATE_HORS_CAMPAGNES, type CampagneDatee } from "@/lib/calculs/dates";
import {
  champsDuFormulaire,
  lireNombreFr,
  messagePoint,
  preremplir,
  type CleChampLivraison,
} from "@/lib/calculs/livraisons";

/** Champs numériques du formulaire et leur nature (pour les contrôles). */
const NOMBRES = {
  poidsBrutKg: "poids",
  impuretesPct: "pct",
  poidsNetKg: "poids",
  humiditePct: "pct",
  poidsSpecifiqueKgHl: "mesure",
  proteinesPct: "pct",
  germesPct: "pct",
  calibragePct: "pct",
  poidsCalibreKg: "poids",
  orgettesKg: "poids",
  ergotPct: "pct",
  grelePct: "pct",
} as const;

type CleNombre = keyof typeof NOMBRES;
const estNombre = (k: string): k is CleNombre => k in NOMBRES;

export const MESSAGES = {
  date: "Indiquez la date.",
  numeroBl: "Indiquez le n° du bon.",
  poidsBrutKg: "Le poids brut ne peut pas être vide ou à 0.",
  poidsNetKg: "Le poids net ne peut pas être vide ou à 0.",
  dateInvalide: "Cette date n'existe pas.",
  illisible: "Tapez un nombre, par exemple 12,5.",
  negatif: "Ce nombre ne peut pas être négatif.",
  pctTropGrand: "Un pourcentage ne dépasse pas 100.",
  netTropGrand: "Le poids net est plus grand que le poids brut.",
  calibreTropGrand: "Le poids calibré est plus grand que le poids net.",
  culture: "Choisissez la culture.",
  champ: "Ce champ n'a pas cette culture : choisissez-en un autre.",
} as const;

/** Ce que le navigateur envoie : du texte, tel que tapé. */
export type SaisieBrute = Partial<Record<CleChampLivraison | "cultureId" | "assolementId", string>>;

/** Ce qui est proposé pour une culture de la campagne. */
export type ChoixCulture = {
  cultureId: string;
  /** Ligne Synthèse culture × campagne (lien obligatoire de la livraison). */
  syntheseId: string;
  mesuresDeLivraison: readonly string[];
  /** Lignes d'assolement de la culture dans la campagne (liste « Champ »). */
  assolementIds: readonly string[];
};

const nb = z.number().finite();
const nbFacultatif = nb.nullable();

/** Schéma d'ÉCRITURE strict : ce qui part vers Airtable (clé absente = champ non affiché, jamais écrit). */
export const livraisonEcrite = z.strictObject({
  syntheseId: z.string().regex(/^rec[A-Za-z0-9]{14}$/),
  assolementId: z.string().regex(/^rec[A-Za-z0-9]{14}$/).nullable(),
  date: z.iso.date(),
  numeroBl: z.string().min(1),
  poidsBrutKg: nb.positive(),
  impuretesPct: nbFacultatif.optional(),
  poidsNetKg: nb.positive(),
  humiditePct: nbFacultatif.optional(),
  poidsSpecifiqueKgHl: nbFacultatif.optional(),
  proteinesPct: nbFacultatif.optional(),
  germesPct: nbFacultatif.optional(),
  calibragePct: nbFacultatif.optional(),
  poidsCalibreKg: nbFacultatif.optional(),
  orgettesKg: nbFacultatif.optional(),
  variete: z.string().nullable().optional(),
  ergotPct: nbFacultatif.optional(),
  grelePct: nbFacultatif.optional(),
  observations: z.string().nullable().optional(),
});
export type LivraisonEcrite = z.infer<typeof livraisonEcrite>;

export type Erreurs = Partial<Record<CleChampLivraison | "cultureId" | "assolementId", string>>;

export type Resultat = { ok: true; valeurs: LivraisonEcrite } | { ok: false; erreurs: Erreurs };

const texte = (s: string | undefined) => (s ?? "").trim();

/** Données de la base utiles aux contrôles (absentes = contrôle non fait). */
export type ContexteLivraison = {
  /** Une date n'est acceptée que dans une campagne existante (décision du 15/12/2026)… */
  campagnes?: readonly CampagneDatee[];
  /** … sauf celle déjà enregistrée, si on ne la change pas. */
  dateActuelle?: string;
  /** N° de bon enregistré : gardé tel quel s'il n'est pas changé (les bons RECONST-… ont des minuscules). */
  numeroActuel?: string;
};

/** Majuscules et minuscules = même bon (décision du 15/12/2026). */
export const memeBon = (a: string | undefined, b: string | undefined) => texte(a).toUpperCase() === texte(b).toUpperCase();

/** Lit et contrôle la saisie. `choix` = cultures proposées dans la campagne. */
export function validerLivraison(saisie: SaisieBrute, choix: readonly ChoixCulture[], ctx: ContexteLivraison = {}): Resultat {
  const erreurs: Erreurs = {};
  const culture = choix.find((c) => c.cultureId === saisie.cultureId);
  if (!culture) return { ok: false, erreurs: { cultureId: MESSAGES.culture } };

  const affiches = champsDuFormulaire(culture.mesuresDeLivraison);
  const nombres: Partial<Record<CleNombre, number | null>> = {};

  for (const k of affiches) {
    if (!estNombre(k)) continue;
    const brut = texte(saisie[k]);
    if (brut === "") {
      nombres[k] = null;
      continue;
    }
    const v = lireNombreFr(brut);
    if (v === null) erreurs[k] = messagePoint(brut) ?? MESSAGES.illisible;
    else if (v < 0) erreurs[k] = MESSAGES.negatif;
    else if (NOMBRES[k] === "pct" && v > 100) erreurs[k] = MESSAGES.pctTropGrand;
    nombres[k] = v === null || v < 0 ? null : v;
  }

  // Valeurs retenues = tapées, sinon proposées (ce que l'écran montre en gris).
  const { retenues } = preremplir({
    poidsBrutKg: nombres.poidsBrutKg ?? null,
    impuretesPct: nombres.impuretesPct ?? null,
    poidsNetKg: nombres.poidsNetKg ?? null,
    calibragePct: nombres.calibragePct ?? null,
    poidsCalibreKg: nombres.poidsCalibreKg ?? null,
    orgettesKg: nombres.orgettesKg ?? null,
  });
  nombres.poidsNetKg = retenues.poidsNetKg;
  if (affiches.includes("poidsCalibreKg")) nombres.poidsCalibreKg = retenues.poidsCalibreKg;
  if (affiches.includes("orgettesKg")) nombres.orgettesKg = retenues.orgettesKg;

  // Obligatoires (vide ou à 0) ; une erreur déjà posée (illisible, négatif) reste prioritaire.
  const date = texte(saisie.date);
  if (!date) erreurs.date = MESSAGES.date;
  else if (!dateValide(date)) erreurs.date = MESSAGES.dateInvalide;
  else if (ctx.campagnes && date !== ctx.dateActuelle && !dateDansUneCampagne(ctx.campagnes, date)) erreurs.date = MESSAGE_DATE_HORS_CAMPAGNES;
  const numeroBl = ctx.numeroActuel && memeBon(saisie.numeroBl, ctx.numeroActuel) ? ctx.numeroActuel : texte(saisie.numeroBl).toUpperCase();
  if (!numeroBl) erreurs.numeroBl = MESSAGES.numeroBl;
  for (const k of ["poidsBrutKg", "poidsNetKg"] as const) {
    if (!erreurs[k] && !nombres[k]) erreurs[k] = MESSAGES[k];
  }
  const { poidsBrutKg: brut, poidsNetKg: net, poidsCalibreKg: calibre } = nombres;
  if (!erreurs.poidsNetKg && brut && net && net > brut) erreurs.poidsNetKg = MESSAGES.netTropGrand;
  if (!erreurs.poidsCalibreKg && net && calibre && calibre > net && affiches.includes("poidsCalibreKg"))
    erreurs.poidsCalibreKg = MESSAGES.calibreTropGrand;

  const assolementId = texte(saisie.assolementId) || null;
  if (assolementId && !culture.assolementIds.includes(assolementId)) erreurs.assolementId = MESSAGES.champ;

  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs };

  const valeurs: Record<string, unknown> = { syntheseId: culture.syntheseId, assolementId, date, numeroBl };
  for (const k of affiches) {
    if (k === "date" || k === "numeroBl") continue;
    if (estNombre(k)) valeurs[k] = nombres[k] ?? null;
    else valeurs[k] = texte(saisie[k]) || null;
  }
  return { ok: true, valeurs: livraisonEcrite.parse(valeurs) };
}

/** Bandeau rouge : texte de la maquette si tout vient de cases vides ou à 0, sinon nombre de cases à corriger. */
export function messageBandeau(erreurs: Erreurs): string {
  const n = Object.keys(erreurs).length;
  const obligatoires = new Set<string>([MESSAGES.date, MESSAGES.numeroBl, MESSAGES.poidsBrutKg, MESSAGES.poidsNetKg]);
  if (Object.values(erreurs).every((m) => m && obligatoires.has(m)))
    return n > 1
      ? `${n} champs obligatoires sont vides ou à 0 : corrigez les cases en rouge.`
      : "1 champ obligatoire est vide ou à 0 : corrigez la case en rouge.";
  return n > 1 ? `${n} cases sont à corriger : voyez les cases en rouge.` : "1 case est à corriger : voyez la case en rouge.";
}

/** Valeur d'un nombre déjà enregistré, prête à être modifiée (« 12,5 » ; pas d'arrondi : rien ne change sans le vouloir). */
export const nombreVersSaisie = (v: number | undefined | null) => (v === undefined || v === null ? "" : String(v).replace(".", ","));
