/**
 * Formulaire Nouvel / Modifier achat (maquettes NouvelAchat / ModifierAchat.dc.html) : lecture de la saisie,
 * contrôles, valeurs à écrire, plans d'écriture rejouables. Pur (ni React ni Airtable) : testé dans achat.test.ts.
 * Calculs repris de src/lib/calculs/achats.ts (montant total, répartition par culture, contrôle du total).
 */
import { z } from "zod";
import { dateDansUneCampagne, dateValide, MESSAGE_DATE_HORS_CAMPAGNES, type CampagneDatee } from "@/lib/calculs/dates";
import {
  aUnCatalogue,
  FAMILLES_FORMULAIRE,
  HORS_CULTURE,
  montantTotalLigne,
  repartirAchat,
  repartitionNecessaire,
  TYPES_FORMULAIRE,
  uniteProposee,
  type CultureAchat,
  type TypeFormulaire,
} from "@/lib/calculs/achats";
import { lireNombreFr, messagePoint } from "@/lib/calculs/livraisons";
import { normaliser } from "@/lib/calculs/recherche";

const nb = z.number().finite();
const recId = z.string().regex(/^rec[A-Za-z0-9]{14}$/);
export const estRecId = (s: unknown): s is string => recId.safeParse(s).success;

export const MESSAGES = {
  date: "Indiquez la date.",
  dateInvalide: "Cette date n'existe pas.",
  fournisseur: "Indiquez le fournisseur ou un libellé.",
  totalFacture: "Indiquez le total imprimé sur la facture.",
  ecart: "Le total des lignes ne correspond pas au total de la facture.",
  illisible: "Tapez un nombre, par exemple 1 234,56.",
  type: "Choisissez le type de ligne.",
  famille: "Choisissez la famille.",
  produit: "Choisissez un produit.",
  libelle: "Indiquez un libellé.",
  montant: "Le montant ne peut pas être vide ou à 0.",
  destination: "Choisissez « Mis en stock » ou « Usage immédiat ».",
} as const;

export const DESTINATIONS = ["Mis en stock", "Usage immédiat"] as const;
export type Destination = (typeof DESTINATIONS)[number];

/** `Usages.Sorte` d'une ligne. */
export const SORTE: Record<TypeFormulaire, string> = {
  Intrants: "Intrants",
  Travaux: "Travaux agricoles",
  "Frais généraux": "Frais généraux",
};

/** Unités possibles d'un produit (`Produits.Unité`). */
const UNITES_PRODUIT = ["kg", "t", "l", "dose", "u"] as const;
export const uniteNouveauProduit = (famille: string) => {
  const u = uniteProposee(famille);
  return (UNITES_PRODUIT as readonly string[]).includes(u) ? u : "u";
};

// ---------- Saisie ----------

export type SaisieLigneBrute = {
  /** Ligne déjà enregistrée (Modifier l'achat). */
  achatId?: string;
  type?: string;
  famille?: string;
  /** Produit du catalogue choisi. */
  produitId?: string;
  /** « + Nouveau produit » : nom tapé (le produit est créé à l'enregistrement). */
  nouveauProduit?: string;
  libelle?: string;
  quantite?: string;
  montant?: string;
  taxes?: string;
  destination?: string;
  cochees?: string[];
  mode?: "eur" | "pct";
  /** Valeurs tapées par ligne Synthèse (€ ou %). */
  saisies?: Record<string, string>;
};

export type SaisieAchatBrute = {
  date?: string;
  fournisseur?: string;
  numeroFacture?: string;
  totalFacture?: string;
  lignes: SaisieLigneBrute[];
};

export const saisieAchatSchema = z.strictObject({
  date: z.string().max(20).optional(),
  fournisseur: z.string().max(500).optional(),
  numeroFacture: z.string().max(200).optional(),
  totalFacture: z.string().max(50).optional(),
  lignes: z
    .array(
      z.strictObject({
        achatId: z.string().max(30).optional(),
        type: z.string().max(50).optional(),
        famille: z.string().max(100).optional(),
        produitId: z.string().max(30).optional(),
        nouveauProduit: z.string().max(200).optional(),
        libelle: z.string().max(500).optional(),
        quantite: z.string().max(50).optional(),
        montant: z.string().max(50).optional(),
        taxes: z.string().max(50).optional(),
        destination: z.string().max(50).optional(),
        cochees: z.array(z.string().max(30)).max(50).optional(),
        mode: z.enum(["eur", "pct"]).optional(),
        saisies: z.record(z.string().max(30), z.string().max(50)).optional(),
      }),
    )
    .min(1)
    .max(60),
});

export type ProduitCatalogue = { id: string; nom: string; famille?: string; unite?: string };

export type ContexteAchat = {
  /** Une date n'est acceptée que dans une campagne de la base, sauf celle déjà enregistrée (décision du 15/12/2026). */
  campagnes?: readonly CampagneDatee[];
  dateActuelle?: string;
  /** Lignes enregistrées sans produit (type et famille en base) : les seules à pouvoir rester sans produit. */
  sansProduit?: ReadonlyMap<string, { type?: string; famille?: string }>;
  cultures: readonly CultureAchat[];
  produits: readonly ProduitCatalogue[];
};

// ---------- Valeurs écrites ----------

export const usageEcrit = z.strictObject({
  syntheseId: recId,
  montantEur: nb.refine((v) => v !== 0),
  mode: z.enum(["Saisi", "Prorata surfaces"]),
});
export type UsageEcrit = z.infer<typeof usageEcrit>;

export const ligneEcrite = z.strictObject({
  achatId: recId.nullable(),
  type: z.enum(TYPES_FORMULAIRE),
  famille: z.string().min(1),
  /** Produit du catalogue (existant ou à créer) ; null hors catalogue. */
  produit: z.union([z.strictObject({ id: recId }), z.strictObject({ nouveau: z.string().min(1), unite: z.string() })]).nullable(),
  /** Libellé tapé (hors catalogue) ; null pour une ligne de catalogue (nom du produit). */
  libelle: z.string().min(1).nullable(),
  quantite: nb.nullable(),
  montantProduitEur: nb.refine((v) => v !== 0),
  taxesEur: nb.nullable(),
  destination: z.enum(DESTINATIONS).nullable(),
  /** null = la ligne n'a pas d'usage par culture (ses usages éventuels sont supprimés). */
  usages: z.array(usageEcrit).nullable(),
});
export type LigneEcrite = z.infer<typeof ligneEcrite>;

export const achatEcrit = z.strictObject({
  date: z.iso.date(),
  fournisseur: z.string().min(1),
  numeroFacture: z.string().nullable(),
  totalFactureEur: nb.refine((v) => v !== 0),
  lignes: z.array(ligneEcrite).min(1),
});
export type AchatEcrit = z.infer<typeof achatEcrit>;

export type CleLigne = "type" | "famille" | "produit" | "libelle" | "quantite" | "montant" | "taxes" | "destination" | "repartition";
export type ErreursAchat = {
  entete?: Partial<Record<"date" | "fournisseur" | "totalFacture", string>>;
  lignes?: Partial<Record<CleLigne, string>>[];
};
export type ResultatAchat = { ok: true; valeurs: AchatEcrit } | { ok: false; erreurs: ErreursAchat; bandeau: string };

// ---------- Outils ----------

const texte = (s: string | undefined) => (s ?? "").trim();

/** Nombre facultatif : vide → null ; illisible → erreur. */
function nombre(s: string | undefined): { v: number | null; illisible: boolean } {
  const t = texte(s);
  if (!t) return { v: null, illisible: false };
  const v = lireNombreFr(t);
  return v === null ? { v: null, illisible: true } : { v, illisible: false };
}

const illisible = (t: string | undefined) => messagePoint(t) ?? MESSAGES.illisible;
const cts = (x: number) => Math.sign(x) * Math.round(Math.abs(x) * 100);

/** Familles proposées pour une ligne : celles du type, plus « Hors culture » si c'est la famille enregistrée. */
export function famillesDeLigne(type: TypeFormulaire, actuelle?: string | null): string[] {
  const liste = [...FAMILLES_FORMULAIRE[type]];
  return actuelle === HORS_CULTURE ? [...liste, HORS_CULTURE] : liste;
}

/** Produit du catalogue de même nom dans la famille (sans accents ni majuscules). */
export function produitDuNom(produits: readonly ProduitCatalogue[], famille: string, nom: string): ProduitCatalogue | undefined {
  const n = normaliser(nom.trim());
  return produits.find((p) => p.famille === famille && normaliser(p.nom.trim()) === n);
}

/** Répartition d'une ligne à partir de la saisie (mêmes règles à l'écran et au serveur). */
export function repartitionDeLigne(l: SaisieLigneBrute, cultures: readonly CultureAchat[]) {
  const type = (TYPES_FORMULAIRE as readonly string[]).includes(l.type ?? "") ? (l.type as TypeFormulaire) : null;
  if (!type) return null;
  if (!repartitionNecessaire({ type, famille: l.famille ?? "", destination: l.destination })) return null;
  const montant = montantTotalLigne(nombre(l.montant).v, nombre(l.taxes).v, type);
  const ids = new Set(cultures.map((c) => c.syntheseId));
  const saisies: Record<string, number | null> = {};
  for (const [id, v] of Object.entries(l.saisies ?? {})) if (ids.has(id) && texte(v)) saisies[id] = nombre(v).v;
  return repartirAchat({
    montantEur: montant,
    mode: l.mode ?? "eur",
    cultures,
    cochees: (l.cochees ?? []).filter((id) => ids.has(id)),
    saisies,
  });
}

/** Σ montants totaux des lignes lisibles, au centime. */
export function totalDesLignes(lignes: readonly SaisieLigneBrute[]): number {
  return (
    lignes.reduce((a, l) => {
      const type = (TYPES_FORMULAIRE as readonly string[]).includes(l.type ?? "") ? (l.type as TypeFormulaire) : "Travaux";
      return a + cts(montantTotalLigne(nombre(l.montant).v, nombre(l.taxes).v, type) ?? 0);
    }, 0) / 100
  );
}

export function bandeauAchat(n: number, ecart: boolean): string {
  return `${n} ${n > 1 ? "erreurs" : "erreur"} : corrigez les cases en rouge${ecart ? " (le total des lignes ne correspond pas à la facture)" : ""}. Les lignes en erreur ont un point rouge.`;
}

// ---------- Contrôles ----------

/** La ligne est enregistrée sans produit, avec le même type et la même famille (`ctx.sansProduit` absent = pas de contrôle). */
const resteSansProduit = (ctx: ContexteAchat, achatId: string, type: string, famille: string) => {
  if (!ctx.sansProduit) return true;
  const a = ctx.sansProduit.get(achatId);
  return a?.type === type && a?.famille === famille;
};

/**
 * Contrôles au clic sur « Enregistrer » (decisions.md 27/11 « Erreurs de saisie ») : date, fournisseur / libellé,
 * total de la facture (= Σ lignes) ; par ligne : type, famille, produit (catalogue) ou libellé, montant ≠ 0 (avoir
 * négatif accepté), destination d'un intrant, répartition juste. Quantité et taxes facultatives ; quantité 0 = vide.
 */
export function validerAchat(s: SaisieAchatBrute, ctx: ContexteAchat): ResultatAchat {
  const entete: NonNullable<ErreursAchat["entete"]> = {};
  const lignesErr: Partial<Record<CleLigne, string>>[] = [];
  let n = 0;

  const date = texte(s.date);
  if (!date) entete.date = MESSAGES.date;
  else if (!dateValide(date)) entete.date = MESSAGES.dateInvalide;
  else if (ctx.campagnes && date !== ctx.dateActuelle && !dateDansUneCampagne(ctx.campagnes, date)) entete.date = MESSAGE_DATE_HORS_CAMPAGNES;
  const fournisseur = texte(s.fournisseur);
  if (!fournisseur) entete.fournisseur = MESSAGES.fournisseur;

  const lignes: LigneEcrite[] = [];
  for (const l of s.lignes) {
    const e: Partial<Record<CleLigne, string>> = {};
    const type = (TYPES_FORMULAIRE as readonly string[]).includes(l.type ?? "") ? (l.type as TypeFormulaire) : null;
    if (!type) e.type = MESSAGES.type;
    const famille = texte(l.famille);
    // « Hors culture » : seulement pour garder la famille d'une ligne déjà enregistrée (import).
    if (type && !FAMILLES_FORMULAIRE[type].includes(famille) && !(l.achatId && famille === HORS_CULTURE)) e.famille = MESSAGES.famille;

    // Produit ou libellé.
    let produit: LigneEcrite["produit"] = null;
    let libelle: string | null = null;
    if (type && aUnCatalogue(type, famille)) {
      const choisi = l.produitId ? ctx.produits.find((p) => p.id === l.produitId && p.famille === famille) : undefined;
      const nom = texte(l.nouveauProduit);
      if (choisi) produit = { id: choisi.id };
      else if (nom) {
        const existant = produitDuNom(ctx.produits, famille, nom);
        produit = existant ? { id: existant.id } : { nouveau: nom, unite: uniteNouveauProduit(famille) };
      } else if (l.achatId && texte(l.libelle) && resteSansProduit(ctx, l.achatId, type, famille)) libelle = texte(l.libelle);
      // Ligne enregistrée sans produit (historique : ristournes, épandages…) : elle garde son libellé.
      else e.produit = MESSAGES.produit;
    } else {
      libelle = texte(l.libelle) || null;
      if (!libelle) e.libelle = MESSAGES.libelle;
    }

    const q = nombre(l.quantite);
    if (q.illisible) e.quantite = illisible(l.quantite);
    const m = nombre(l.montant);
    if (m.illisible) e.montant = illisible(l.montant);
    else if (!m.v || cts(m.v) === 0) e.montant = MESSAGES.montant;
    const tx = type === "Intrants" ? nombre(l.taxes) : { v: null, illisible: false };
    if (tx.illisible) e.taxes = illisible(l.taxes);

    let destination: Destination | null = null;
    if (type === "Intrants") {
      if ((DESTINATIONS as readonly string[]).includes(l.destination ?? "")) destination = l.destination as Destination;
      else e.destination = MESSAGES.destination;
    }

    // Répartition : seulement si le montant est lisible (sinon l'erreur est sur le montant).
    let usages: UsageEcrit[] | null = null;
    const rep = type && !e.taxes ? repartitionDeLigne({ ...l, type, famille, destination: destination ?? undefined }, ctx.cultures) : null;
    if (rep) {
      const saisieIllisible = Object.values(l.saisies ?? {}).find((v) => nombre(v).illisible);
      if (saisieIllisible !== undefined) e.repartition = illisible(saisieIllisible);
      else if (m.v && rep.erreur) e.repartition = rep.message;
      usages = rep.parts
        .filter((p) => p.cochee && cts(p.montantEur) !== 0)
        .map((p) => ({ syntheseId: p.syntheseId, montantEur: p.montantEur, mode: p.mode }));
    }

    n += Object.keys(e).length;
    lignesErr.push(e);
    if (type && m.v)
      lignes.push({
        achatId: l.achatId && estRecId(l.achatId) ? l.achatId : null,
        type,
        famille,
        produit,
        libelle,
        quantite: q.v || null,
        montantProduitEur: m.v,
        taxesEur: type === "Intrants" ? tx.v : null,
        destination,
        usages,
      });
  }

  // Total de la facture : obligatoire, égal à Σ lignes.
  const tf = nombre(s.totalFacture);
  const totalLignes = totalDesLignes(s.lignes);
  let ecart = false;
  if (tf.illisible) entete.totalFacture = illisible(s.totalFacture);
  else if (!tf.v) entete.totalFacture = MESSAGES.totalFacture;
  else if (cts(tf.v) !== cts(totalLignes)) {
    entete.totalFacture = MESSAGES.ecart;
    ecart = true;
  }
  n += Object.keys(entete).length;

  if (n > 0) return { ok: false, erreurs: { entete, lignes: lignesErr }, bandeau: bandeauAchat(n, ecart) };
  const valeurs = achatEcrit.parse({
    date,
    fournisseur,
    numeroFacture: texte(s.numeroFacture) || null,
    totalFactureEur: tf.v,
    lignes,
  });
  return { ok: true, valeurs };
}

// ---------- Plans d'écriture (rejouables) ----------

export type LigneExistante = { id: string };
export type PlanLignes = {
  /** Index (dans `voulues`) des lignes à créer. */
  creer: number[];
  /** Index des lignes déjà enregistrées (à mettre à jour si elles changent). */
  garder: number[];
  /** Lignes de la facture en base absentes du formulaire : supprimées avec leurs usages. */
  supprimer: string[];
  /** Lignes du formulaire qui ne sont plus dans la facture (supprimées ailleurs) : l'enregistrement est refusé. */
  disparues: string[];
};

/**
 * Lignes : celles du formulaire avec un ID sont gardées, les autres créées ; les lignes en base que le formulaire
 * n'a plus sont supprimées. Rejouer la même demande après une coupure converge (les lignes créées par l'essai
 * interrompu, inconnues du formulaire, sont supprimées et recréées une seule fois).
 */
export function planLignes(existantes: readonly LigneExistante[], voulues: readonly Pick<LigneEcrite, "achatId">[]): PlanLignes {
  const ids = new Set(existantes.map((e) => e.id));
  const gardees = new Set(voulues.flatMap((v) => (v.achatId ? [v.achatId] : [])));
  const plan: PlanLignes = { creer: [], garder: [], supprimer: [], disparues: [] };
  voulues.forEach((v, i) => {
    if (!v.achatId) plan.creer.push(i);
    else if (ids.has(v.achatId)) plan.garder.push(i);
    else plan.disparues.push(v.achatId);
  });
  plan.supprimer = existantes.filter((e) => !gardees.has(e.id)).map((e) => e.id);
  return plan;
}

export type UsageExistant = {
  id: string;
  syntheseId?: string;
  montantEur?: number;
  mode?: string;
  sorte?: string;
  famille?: string;
  date?: string;
};
export type UsageVoulu = UsageEcrit & { sorte: string; famille: string; date: string };
export type PlanUsages = {
  creer: UsageVoulu[];
  modifier: { id: string; usage: UsageVoulu }[];
  supprimer: string[];
};

/**
 * Usages d'une ligne : un usage par culture voulue (le premier existant est gardé et mis à jour s'il change, les
 * doublons supprimés) ; les usages des cultures non voulues sont supprimés. `horsCampagne` : usages liés à une
 * culture d'une autre campagne, jamais touchés. `voulus = null` : la ligne n'a plus d'usage par culture.
 */
export function planUsages(
  existants: readonly UsageExistant[],
  voulus: readonly UsageVoulu[] | null,
  horsCampagne: ReadonlySet<string> = new Set(),
): PlanUsages {
  const plan: PlanUsages = { creer: [], modifier: [], supprimer: [] };
  const parCulture = new Map<string, UsageExistant[]>();
  for (const u of existants) {
    if (horsCampagne.has(u.id)) continue;
    if (!u.syntheseId) {
      plan.supprimer.push(u.id);
      continue;
    }
    const l = parCulture.get(u.syntheseId) ?? [];
    l.push(u);
    parCulture.set(u.syntheseId, l);
  }
  const voulusParCulture = new Map((voulus ?? []).map((v) => [v.syntheseId, v]));
  for (const [syntheseId, liste] of parCulture) {
    const v = voulusParCulture.get(syntheseId);
    if (!v) {
      plan.supprimer.push(...liste.map((u) => u.id));
      continue;
    }
    const [premier, ...doublons] = liste;
    plan.supprimer.push(...doublons.map((u) => u.id));
    // Le mode seul ne justifie pas une écriture (même montant = même usage, tel qu'il a été saisi ou importé).
    const change =
      cts(premier.montantEur ?? NaN) !== cts(v.montantEur) ||
      premier.sorte !== v.sorte ||
      premier.famille !== v.famille ||
      (premier.date ?? null) !== v.date;
    if (change) plan.modifier.push({ id: premier.id, usage: v });
  }
  for (const v of voulus ?? []) if (!parCulture.has(v.syntheseId)) plan.creer.push(v);
  return plan;
}
