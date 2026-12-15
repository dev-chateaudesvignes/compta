/**
 * Écran Ventes (maquettes Ventes.dc.html, NouvelleVente.dc.html, NouvelleAidePAC.dc.html) : calculs d'affichage.
 * TypeScript pur : ni React ni Airtable. Quantités en t, montants en €.
 *
 * API pour le front :
 * - `construireVentes({ synthese, ventes })` → onglets culture (ordre `Cultures.Ordre`, Jachère comprise), avec pour
 *   chacun : lignes triées comme la maquette (Vente de grain, Paille / foin, Aides PAC, Indemnité grêle ; date
 *   croissante dans chaque type, sans date à la fin), Cumul vente (t), Part de la récolte vendue, totaux.
 *   Entrées : les lignes Synthèse de LA campagne affichée et les ventes liées à ces lignes.
 * - `sousTitreOnglet(onglet)` → « 7 ventes · 29 845 € net » ; `resumeOnglet(onglet)` → « Grain : … · Total net : … ».
 * - `afficherMontant(cellule, decimales)` / `afficherDate(texte)` → texte français (« sans date » pour une date vide).
 * Formulaire Nouvelle / Modifier vente :
 * - `culturesPourVente(type, synthese)` → cultures proposées (Jachère grisée pour la vente de grain).
 * - `montantNetVente(brut, taxes, cotisations)`, `prixMoyenVente(net, quantite)`, `erreursVente(saisie)`.
 * Formulaire Nouvelle / Modifier aide PAC :
 * - `culturesAidePac(synthese)` → cultures de la répartition (surface PAC > 0), dans l'ordre.
 * - `repartirAidePac({ montantEur, cultures, saisies })` → parts proposées (prorata des surfaces, au centime,
 *   reste sur la dernière culture non saisie), parts retenues, « Reste à répartir », erreurs.
 * - `aidePacPourFormulaire(numero, ventes, synthese)` → valeurs de départ de « Modifier l'aide PAC ».
 * - `prochainNumeroAidePac(anneeRecolte, ventes)` → « PAC-2026-2 ».
 * - `lireNombreFr` (de livraisons.ts) pour lire les cases tapées.
 *
 * Données imparfaites (convention de synthese.ts / livraisons.ts) : une valeur « à vérifier » donne une cellule
 * `{ valeur: null, aVerifier: true }` et rend « à vérifier » les totaux qui en dépendent. Rien ne plante.
 * Une vente sans date est normale (historique, décision « Pas de fausse date » du 07/12) : elle n'est pas à vérifier.
 */
import { nombreFr, type Affichage } from "./format";
import {
  dateFr,
  estAVerifier,
  ratio,
  somme,
  type Cellule,
  type ChampsAVerifier,
  type Texte,
} from "./livraisons";

import { auPlusFortReste } from "./prorata";
export { lireNombreFr } from "./livraisons";
export type { Cellule, Texte };

// ---------- Entrées (mêmes clés que les schémas de lecture, pour pouvoir les étaler) ----------

/** Une ligne Synthèse (culture × campagne) : schéma `synthese`. */
export type SyntheseVentesCalc = ChampsAVerifier & {
  id: string;
  /** ID de la culture (pour l'URL de l'onglet). */
  culture?: string;
  nomCulture?: string;
  couleur?: string;
  ordre?: number;
  /** Décochée = Jachère : pas proposée pour la vente de grain. */
  seLivre?: boolean;
  surfacePacHa?: number;
  /** Récolte de la culture (rollup des poids nets livrés), base de la part vendue. */
  tonnageLivreT?: number;
};

/** Une vente ou la part d'une aide PAC : schéma `ventes`. */
export type VenteCalc = ChampsAVerifier & {
  id: string;
  numero?: number;
  /** Lien Synthèse ; absent ou inconnu = vente « à vérifier », hors onglets. */
  synthese?: string;
  type?: string;
  /** ISO aaaa-mm-jj. */
  date?: string;
  quantiteNetteT?: number;
  montantBrutEur?: number;
  taxesEur?: number;
  cotisationsEur?: number;
  /** Formule Airtable brut − taxes − cotisations. */
  montantNetEur?: number;
  numeroAidePac?: string;
  note?: string;
  cleImport?: string;
};

// ---------- Types de vente ----------

/** Ordre des types = ordre du bloc Chiffre d'affaires du compte d'exploitation (et de la maquette). */
export const TYPES_VENTE = ["Vente de grain", "Paille / foin", "Aides PAC", "Indemnité grêle"] as const;
export type TypeVente = (typeof TYPES_VENTE)[number];

/** Types proposés dans Nouvelle vente (les aides PAC ont leur propre formulaire, décision du 02/12). */
export const TYPES_FORMULAIRE_VENTE = ["Vente de grain", "Paille / foin", "Indemnité grêle"] as const;
export type TypeFormulaireVente = (typeof TYPES_FORMULAIRE_VENTE)[number];

const GRAIN: TypeVente = "Vente de grain";
const AIDE_PAC: TypeVente = "Aides PAC";

const estTypeConnu = (t: string | undefined): t is TypeVente => (TYPES_VENTE as readonly string[]).includes(t ?? "");

// ---------- Sorties ----------

export type LigneVente = {
  id: string;
  numero: number | null;
  /** ISO ; null = sans date (normal pour l'historique). */
  date: Texte;
  /** jj/mm/aaaa. */
  dateFr: Texte;
  /** Libellé du type (celui d'Airtable = celui de la maquette) ; « à vérifier » si vide ou inconnu. */
  type: Texte;
  estGrain: boolean;
  estAidePac: boolean;
  /**
   * Lignes de grain sans quantité de l'historique importé : « ajustement import » (encaissé FARM − contrats)
   * ou « ristourne » (coopérative). null pour les autres. Information : la maquette n'en montre rien.
   */
  complement: "ajustement import" | "ristourne" | null;
  /** Quantité nette ; vide hors grain (sauf si Airtable en a une : rien de caché). */
  quantiteT: Cellule;
  montantBrutEur: Cellule;
  taxesEur: Cellule;
  cotisationsEur: Cellule;
  montantNetEur: Cellule;
  /** Cumul des quantités de grain jusqu'à cette ligne ; vide pour une ligne sans quantité ou hors grain. */
  cumulT: Cellule;
  /** Cumul ÷ récolte × 100 (non plafonné) ; vide si pas de cumul ou récolte vide / 0. */
  partVenduePct: Cellule;
  /** Largeur de la barre (0 à 100) ; null = pas de barre (« — » dans la maquette). */
  largeurBarrePct: number | null;
  /** Aides PAC : n° qui regroupe les parts (lien « Modifier l'aide PAC ») ; « à vérifier » s'il manque. */
  numeroAidePac: Texte;
  /** Menu « ⋯ » : aide PAC → « Modifier l'aide PAC », pas de Supprimer (il se fait dans l'écran de l'aide). */
  action: { modifier: "vente" | "aide-pac"; supprimable: boolean };
  note: string;
  /** Au moins une valeur de la vente est à vérifier. */
  aVerifier: boolean;
  /** Vente d'origine (pour le formulaire Modifier). */
  source: VenteCalc;
};

export type OngletVentes = {
  /** Ligne Synthèse de l'onglet (lien Synthèse des nouvelles ventes). */
  syntheseId: string;
  cultureId: string | null;
  nom: Texte;
  couleur: string;
  /** Tonnage livré de la culture (Synthèse). */
  recolteT: Cellule;
  nbVentes: number;
  /** Σ montants nets = `Synthèse.Total chiffre d'affaires`. */
  totalNetEur: Cellule;
  /** Ventes de grain : quantité vendue, net (lignes sans quantité comprises), prix moyen = net ÷ quantité. */
  grain: { quantiteT: Cellule; netEur: Cellule; prixMoyenEurT: Cellule };
  /** Part de la récolte vendue de la culture (quantité vendue ÷ récolte × 100). */
  partVenduePct: Cellule;
  lignes: LigneVente[];
};

export type EcranVentes = {
  onglets: OngletVentes[];
  /** Ventes dont la ligne Synthèse est vide ou inconnue : à montrer « à vérifier ». */
  sansCulture: LigneVente[];
};

/** Décimales de l'écran (maquette). */
export const DECIMALES = { quantiteT: 1, cumulT: 1, partPct: 0, montantEur: 2, ongletEur: 0, prixEurT: 2 } as const;

// ---------- Outils ----------

const vide: Cellule = { valeur: null, aVerifier: false };
const aVerif: Cellule = { valeur: null, aVerifier: true };
const val = (valeur: number | null): Cellule => ({ valeur, aVerifier: false });
const texte = (valeur: string | null | undefined): Texte => ({ valeur: valeur || null, aVerifier: false });
const texteAVerif: Texte = { valeur: null, aVerifier: true };

function nombre<T extends ChampsAVerifier>(x: T, cle: keyof T & string): Cellule {
  if (estAVerifier(x, cle)) return aVerif;
  const v = x[cle];
  return typeof v === "number" && Number.isFinite(v) ? val(v) : vide;
}

const fois = (c: Cellule, k: number): Cellule => (c.valeur === null ? c : val(c.valeur * k));

const parOrdre = (a: SyntheseVentesCalc, b: SyntheseVentesCalc) =>
  (a.ordre ?? 999) - (b.ordre ?? 999) || (a.nomCulture ?? "").localeCompare(b.nomCulture ?? "", "fr");

const rangType = (l: LigneVente) => {
  const i = (TYPES_VENTE as readonly string[]).indexOf(l.type.valeur ?? "");
  return i < 0 ? TYPES_VENTE.length : i;
};

/** Tri de la maquette : type (ordre du compte d'exploitation), puis date croissante (sans date à la fin), puis N°. */
function parTypeEtDate(a: LigneVente, b: LigneVente): number {
  return (
    rangType(a) - rangType(b) ||
    (a.date.valeur ?? "9999").localeCompare(b.date.valeur ?? "9999") ||
    (a.numero ?? Infinity) - (b.numero ?? Infinity) ||
    a.id.localeCompare(b.id)
  );
}

function complement(v: VenteCalc, type: string | undefined): LigneVente["complement"] {
  if (type !== GRAIN || v.quantiteNetteT) return null;
  const cle = v.cleImport ?? "";
  const note = (v.note ?? "").toUpperCase();
  if (cle.endsWith("-AJ") || note.startsWith("AJUSTEMENT IMPORT")) return "ajustement import";
  if (cle.endsWith("-RIST") || note.startsWith("RISTOURNE")) return "ristourne";
  return null;
}

// ---------- Lignes ----------

function ligne(v: VenteCalc): LigneVente {
  const typeAVerif = estAVerifier(v, "type") || !estTypeConnu(v.type);
  const type = typeAVerif ? texteAVerif : texte(v.type);
  const estGrain = !typeAVerif && v.type === GRAIN;
  const estAidePac = !typeAVerif && v.type === AIDE_PAC;
  const date = estAVerifier(v, "date") ? texteAVerif : texte(v.date);

  // Montant brut obligatoire et ≠ 0 (decisions.md « Erreurs de saisie », 27/11).
  const brut = nombre(v, "montantBrutEur");
  const montantBrutEur = brut.valeur ? brut : aVerif;
  const taxesEur = nombre(v, "taxesEur");
  const cotisationsEur = nombre(v, "cotisationsEur");
  // Net = formule Airtable ; si elle manque, recalculé depuis le brut (même formule).
  let montantNetEur = nombre(v, "montantNetEur");
  if (!montantNetEur.aVerifier && montantNetEur.valeur === null) {
    montantNetEur =
      montantBrutEur.aVerifier || taxesEur.aVerifier || cotisationsEur.aVerifier
        ? aVerif
        : val(montantNetVente(montantBrutEur.valeur, taxesEur.valeur, cotisationsEur.valeur));
  }

  const q = nombre(v, "quantiteNetteT");
  const quantiteT = q.valeur === 0 ? vide : q;
  const numeroAidePac = !estAidePac
    ? texte(null)
    : estAVerifier(v, "numeroAidePac") || !v.numeroAidePac
      ? texteAVerif
      : texte(v.numeroAidePac);

  return {
    id: v.id,
    numero: v.numero ?? null,
    date,
    dateFr: dateFr(date),
    type,
    estGrain,
    estAidePac,
    complement: complement(v, typeAVerif ? undefined : v.type),
    quantiteT,
    montantBrutEur,
    taxesEur,
    cotisationsEur,
    montantNetEur,
    cumulT: vide,
    partVenduePct: vide,
    largeurBarrePct: null,
    numeroAidePac,
    action: { modifier: estAidePac ? "aide-pac" : "vente", supprimable: !estAidePac },
    note: v.note ?? "",
    aVerifier:
      v.aVerifier.length > 0 ||
      typeAVerif ||
      montantBrutEur.aVerifier ||
      montantNetEur.aVerifier ||
      numeroAidePac.aVerifier,
    source: v,
  };
}

/** Cumul vente et part de la récolte, ligne par ligne, dans l'ordre du tableau (grain avec quantité seulement). */
function cumuler(lignes: LigneVente[], recolteT: Cellule): void {
  let cumul: Cellule = val(0);
  for (const l of lignes) {
    if (!l.estGrain || (l.quantiteT.valeur === null && !l.quantiteT.aVerifier)) continue;
    cumul = somme([cumul, l.quantiteT]);
    l.cumulT = cumul;
    l.partVenduePct = fois(ratio(cumul, recolteT), 100);
    l.largeurBarrePct = l.partVenduePct.valeur === null ? null : Math.max(0, Math.min(100, l.partVenduePct.valeur));
  }
}

// ---------- Écran ----------

export function construireVentes(entree: {
  synthese: readonly SyntheseVentesCalc[];
  ventes: readonly VenteCalc[];
}): EcranVentes {
  const lignesSynthese = new Map(entree.synthese.map((s) => [s.id, s]));
  const parSynthese = new Map<string, LigneVente[]>();
  const sansCulture: LigneVente[] = [];
  for (const v of entree.ventes) {
    const l = ligne(v);
    if (v.synthese && lignesSynthese.has(v.synthese) && !estAVerifier(v, "synthese")) {
      parSynthese.set(v.synthese, [...(parSynthese.get(v.synthese) ?? []), l]);
    } else sansCulture.push({ ...l, aVerifier: true });
  }

  // Onglet = culture de la campagne (surface ou récolte) ou qui a des ventes. Jachère comprise (décision du 27/11).
  const affichees = entree.synthese
    .filter(
      (s) =>
        parSynthese.has(s.id) ||
        (s.surfacePacHa ?? 0) > 0 ||
        (s.tonnageLivreT ?? 0) > 0 ||
        estAVerifier(s, "surfacePacHa"),
    )
    .sort(parOrdre);

  const onglets = affichees.map((s): OngletVentes => {
    const lignes = (parSynthese.get(s.id) ?? []).sort(parTypeEtDate);
    const recolteT = nombre(s, "tonnageLivreT");
    cumuler(lignes, recolteT);
    const grain = lignes.filter((l) => l.estGrain);
    const quantiteT = somme(grain.map((l) => l.quantiteT));
    const netEur = somme(grain.map((l) => l.montantNetEur));
    return {
      syntheseId: s.id,
      cultureId: s.culture ?? null,
      nom: s.nomCulture && !estAVerifier(s, "nomCulture") ? texte(s.nomCulture) : texteAVerif,
      couleur: s.couleur && !estAVerifier(s, "couleur") ? s.couleur : "#6B7280",
      recolteT,
      nbVentes: lignes.length,
      totalNetEur: somme(lignes.map((l) => l.montantNetEur)),
      grain: { quantiteT, netEur, prixMoyenEurT: ratio(netEur, quantiteT) },
      partVenduePct: fois(ratio(quantiteT, recolteT), 100),
      lignes,
    };
  });

  return { onglets, sansCulture: sansCulture.sort(parTypeEtDate) };
}

// ---------- Textes de l'écran ----------

/** Nombre au format français avec unité ; « — » si vide, « à vérifier » si imparfait. */
export function afficherMontant(c: Cellule, decimales: number, unite = ""): Affichage {
  if (c.aVerifier) return { texte: "à vérifier", etat: "a-verifier" };
  if (c.valeur === null) return { texte: "—", etat: "vide" };
  return { texte: nombreFr(c.valeur, decimales) + (unite ? ` ${unite}` : ""), etat: "normal" };
}

/** Date d'une ligne : jj/mm/aaaa, « sans date » (décision du 07/12), ou « à vérifier ». */
export function afficherDate(t: Texte): Affichage {
  if (t.aVerifier) return { texte: "à vérifier", etat: "a-verifier" };
  if (t.valeur === null) return { texte: "sans date", etat: "vide" };
  return { texte: t.valeur, etat: "normal" };
}

const enTexte = (c: Cellule, d: number) => afficherMontant(c, d).texte;

/** Sous-titre de l'onglet : « 7 ventes · 29 845 € net », « 1 vente · … », « aucune vente ». */
export function sousTitreOnglet(o: OngletVentes): string {
  if (!o.nbVentes) return "aucune vente";
  const net = o.totalNetEur.aVerifier ? "à vérifier" : `${enTexte(o.totalNetEur, DECIMALES.ongletEur)} € net`;
  return `${o.nbVentes} vente${o.nbVentes > 1 ? "s" : ""} · ${net}`;
}

/** Résumé en tête du tableau (maquette) : partie grain seulement s'il y a une quantité vendue. */
export function resumeOnglet(o: OngletVentes): string {
  const total = `Total net : ${enTexte(o.totalNetEur, DECIMALES.montantEur)}${o.totalNetEur.aVerifier ? "" : " €"}`;
  const q = o.grain.quantiteT;
  if (!q.aVerifier && !q.valeur) return total;
  const prix = o.grain.prixMoyenEurT;
  return (
    `Grain : ${enTexte(q, DECIMALES.quantiteT)}${q.aVerifier ? "" : " t"} vendues · ` +
    `prix moyen ${enTexte(prix, DECIMALES.prixEurT)}${prix.valeur === null ? "" : " €/t"} · ${total}`
  );
}

// ---------- Formulaire Nouvelle / Modifier vente ----------

export type CulturePourVente = { syntheseId: string; nom: string; couleur: string; desactivee: boolean };

/**
 * Cultures du formulaire : celles de la campagne (surface PAC > 0), dans l'ordre ; une culture qui ne se livre pas
 * (Jachère) est grisée pour la vente de grain (décision du 27/11).
 */
export function culturesPourVente(
  type: TypeFormulaireVente,
  synthese: readonly SyntheseVentesCalc[],
): CulturePourVente[] {
  return culturesDeLaCampagne(synthese).map((s) => ({
    syntheseId: s.id,
    nom: s.nomCulture ?? "à vérifier",
    couleur: s.couleur ?? "#6B7280",
    desactivee: type === GRAIN && s.seLivre === false,
  }));
}

function culturesDeLaCampagne(synthese: readonly SyntheseVentesCalc[]): SyntheseVentesCalc[] {
  return synthese.filter((s) => (s.surfacePacHa ?? 0) > 0).sort(parOrdre);
}

/** Montant net = brut − taxes − cotisations (taxes et cotisations vides = 0) ; brut vide = null. */
export function montantNetVente(brut: number | null, taxes: number | null, cotisations: number | null): number | null {
  return brut === null ? null : brut - (taxes ?? 0) - (cotisations ?? 0);
}

/** Prix moyen = montant net ÷ quantité ; null sans quantité (ou à 0) ou sans montant. */
export function prixMoyenVente(net: number | null, quantiteT: number | null): number | null {
  return net === null || !quantiteT ? null : net / quantiteT;
}

export type SaisieVente = {
  type: TypeFormulaireVente;
  /** ISO ou vide. */
  date: string | null;
  quantiteT: number | null;
  montantBrutEur: number | null;
};

export type ErreurVente = "date" | "quantiteT" | "montantBrutEur";

/** Messages de la maquette, sous chaque case en rouge. */
export const MESSAGES_VENTE: Record<ErreurVente, string> = {
  date: "Indiquez la date.",
  quantiteT: "La quantité ne peut pas être vide ou à 0.",
  montantBrutEur: "Le montant ne peut pas être vide ou à 0.",
};

/** Cases en erreur : date vide ; quantité vide ou 0 (grain seulement) ; montant brut vide ou 0. */
export function erreursVente(s: SaisieVente): ErreurVente[] {
  const e: ErreurVente[] = [];
  if (!s.date?.trim()) e.push("date");
  if (s.type === GRAIN && !s.quantiteT) e.push("quantiteT");
  if (!s.montantBrutEur) e.push("montantBrutEur");
  return e;
}

/** Bandeau rouge : « 2 champs obligatoires sont vides ou à 0 : corrigez les cases en rouge. » ; null sans erreur. */
export function bandeauErreursVente(erreurs: readonly ErreurVente[]): string | null {
  const n = erreurs.length;
  if (!n) return null;
  return `${n} ${n > 1 ? "champs obligatoires sont vides" : "champ obligatoire est vide"} ou à 0 : corrigez les cases en rouge.`;
}

// ---------- Formulaire aide PAC ----------

export type CultureAidePac = { syntheseId: string; nom: string; couleur: string; surfaceHa: number | null };

/**
 * Cultures de la répartition : celles de la campagne (surface PAC > 0, jachère comprise), dans l'ordre
 * `Cultures.Ordre` (la dernière reçoit le reste des arrondis). Une surface « à vérifier » vaut null.
 */
export function culturesAidePac(synthese: readonly SyntheseVentesCalc[]): CultureAidePac[] {
  return synthese
    .filter((s) => (s.surfacePacHa ?? 0) > 0 || estAVerifier(s, "surfacePacHa"))
    .sort(parOrdre)
    .map((s) => ({
      syntheseId: s.id,
      nom: s.nomCulture ?? "à vérifier",
      couleur: s.couleur ?? "#6B7280",
      surfaceHa: estAVerifier(s, "surfacePacHa") ? null : (s.surfacePacHa ?? null),
    }));
}

export type PartAidePac = {
  syntheseId: string;
  surfaceHa: number | null;
  /** Valeur grise (prorata) ; null tant que le montant est vide. 0 pour une culture saisie à la main. */
  proposeeEur: number | null;
  /** Valeur enregistrée : saisie, sinon proposée, sinon 0. */
  retenueEur: number;
  /** Part retenue ÷ montant × 100 ; null sans montant. */
  pct: number | null;
  saisie: boolean;
};

export type RepartitionAidePac = {
  parts: PartAidePac[];
  surfaceTotaleHa: number;
  totalEur: number;
  /** Montant − Σ parts retenues, au centime ; 0 sans montant. */
  resteEur: number;
  /** « montant » : vide ou 0 ; « reste » : la répartition ne tombe pas juste (montant renseigné). */
  erreurs: ("montant" | "reste")[];
  /** Au moins une part saisie à la main (bouton « Recalculer selon les surfaces »). */
  aDesSaisies: boolean;
};

const cts = (x: number) => Math.round(x * 100);

/**
 * Répartition d'une aide PAC (maquette NouvelleAidePAC, décision du 02/12) : les cultures non saisies se partagent
 * (montant − Σ saisies) au prorata de leur surface, arrondi au centime, la dernière prenant le reste. Calcul en
 * centimes entiers. Si rien ne reste à partager (≤ 0), les parts proposées valent 0. Surface vide = 0 ha.
 */
export function repartirAidePac(entree: {
  montantEur: number | null;
  cultures: readonly { syntheseId: string; surfaceHa: number | null }[];
  /** Montants tapés par culture (null / absent = non saisi). */
  saisies: Readonly<Record<string, number | null | undefined>>;
}): RepartitionAidePac {
  const { montantEur: m, cultures, saisies } = entree;
  const saisie = (id: string) => {
    const v = saisies[id];
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  };
  const libres = cultures.filter((c) => saisie(c.syntheseId) === null);
  const haLibres = libres.reduce((a, c) => a + (c.surfaceHa ?? 0), 0);
  const resteAPartagerCts =
    m === null ? 0 : cts(m) - cultures.reduce((a, c) => a + cts(saisie(c.syntheseId) ?? 0), 0);

  const proposeesCts = new Map<string, number>();
  let acc = 0;
  libres.forEach((c, i) => {
    let v = 0;
    if (resteAPartagerCts > 0) {
      v =
        i === libres.length - 1
          ? resteAPartagerCts - acc
          : haLibres > 0
            ? Math.round((resteAPartagerCts * (c.surfaceHa ?? 0)) / haLibres)
            : 0;
    }
    proposeesCts.set(c.syntheseId, v);
    acc += v;
  });
  if ([...proposeesCts.values()].some((v) => v < 0)) {
    const v = auPlusFortReste(resteAPartagerCts, libres.map((c) => c.surfaceHa ?? 0));
    libres.forEach((c, i) => proposeesCts.set(c.syntheseId, v[i]));
  }

  const parts = cultures.map((c): PartAidePac => {
    const s = saisie(c.syntheseId);
    const p = proposeesCts.get(c.syntheseId);
    const retenueEur = s ?? (p ?? 0) / 100;
    return {
      syntheseId: c.syntheseId,
      surfaceHa: c.surfaceHa,
      proposeeEur: m === null ? null : (p ?? 0) / 100,
      retenueEur,
      pct: m ? (retenueEur / m) * 100 : null,
      saisie: s !== null,
    };
  });

  const totalCts = parts.reduce((a, p) => a + cts(p.retenueEur), 0);
  const resteEur = m === null ? 0 : (cts(m) - totalCts) / 100;
  const erreurs: RepartitionAidePac["erreurs"] = [];
  if (!m || cts(m) === 0) erreurs.push("montant");
  else if (resteEur !== 0) erreurs.push("reste");
  return {
    parts,
    surfaceTotaleHa: cultures.reduce((a, c) => a + (c.surfaceHa ?? 0), 0),
    totalEur: totalCts / 100,
    resteEur,
    erreurs,
    aDesSaisies: parts.some((p) => p.saisie),
  };
}

/** Bandeau rouge du formulaire aide PAC (maquette) ; null sans erreur. */
export function bandeauErreursAidePac(r: RepartitionAidePac): string | null {
  if (r.erreurs.includes("montant")) return "Indiquez le montant de l'aide : corrigez la case en rouge.";
  if (r.erreurs.includes("reste"))
    return `La répartition par culture doit être égale au montant de l'aide (reste à répartir : ${nombreFr(r.resteEur, 2)} €).`;
  return null;
}

export type AidePacExistante = {
  numeroAidePac: string;
  /** Date commune des parts (ISO) ; null si aucune ; « à vérifier » si les parts n'ont pas la même date. */
  date: Texte;
  /** Σ des parts (montants bruts). */
  montantEur: number;
  /**
   * Saisies de départ du formulaire : {} si les parts sont exactement le prorata des surfaces ; sinon toutes les
   * parts telles qu'en base (0 pour une culture de la campagne sans part), pour ne rien changer sans le vouloir.
   */
  saisies: Record<string, number>;
  /** Ventes (parts) par ligne Synthèse, pour mettre à jour / supprimer à l'enregistrement. */
  partsParSynthese: Record<string, string[]>;
  /** Parts liées à une ligne Synthèse hors de la répartition (autre campagne, lien vide) : à vérifier. */
  partsHorsCampagne: string[];
};

/** Valeurs de départ de « Modifier l'aide PAC » à partir de ses parts (ventes de même N° aide PAC). */
export function aidePacPourFormulaire(
  numeroAidePac: string,
  ventes: readonly VenteCalc[],
  synthese: readonly SyntheseVentesCalc[],
): AidePacExistante {
  const parts = ventes.filter((v) => v.type === AIDE_PAC && v.numeroAidePac === numeroAidePac);
  const cultures = culturesAidePac(synthese);
  const ids = new Set(cultures.map((c) => c.syntheseId));
  const partsParSynthese: Record<string, string[]> = {};
  const montants: Record<string, number> = {};
  const partsHorsCampagne: string[] = [];
  let totalCts = 0;
  for (const v of parts) {
    const brut = v.montantBrutEur ?? 0;
    totalCts += cts(brut);
    if (!v.synthese || !ids.has(v.synthese)) {
      partsHorsCampagne.push(v.id);
      continue;
    }
    (partsParSynthese[v.synthese] ??= []).push(v.id);
    montants[v.synthese] = (montants[v.synthese] ?? 0) + brut;
  }
  const montantEur = totalCts / 100;

  const prorata = repartirAidePac({ montantEur, cultures, saisies: {} });
  const estProrata =
    partsHorsCampagne.length === 0 && prorata.parts.every((p) => cts(p.retenueEur) === cts(montants[p.syntheseId] ?? 0));
  const saisies: Record<string, number> = {};
  if (!estProrata) for (const c of cultures) saisies[c.syntheseId] = cts(montants[c.syntheseId] ?? 0) / 100;

  const dates = new Set(parts.map((v) => v.date ?? ""));
  const date: Texte = dates.size > 1 ? texteAVerif : texte([...dates][0]);
  return { numeroAidePac, date, montantEur, saisies, partsParSynthese, partsHorsCampagne };
}

/** N° de la prochaine aide PAC de la campagne : `PAC-<Année de récolte>-<n>` (n = plus grand existant + 1). */
export function prochainNumeroAidePac(anneeRecolte: number, ventes: readonly VenteCalc[]): string {
  const prefixe = `PAC-${anneeRecolte}-`;
  const n = ventes
    .map((v) => v.numeroAidePac ?? "")
    .filter((x) => x.startsWith(prefixe))
    .map((x) => Number(x.slice(prefixe.length)))
    .filter((x) => Number.isInteger(x));
  return `${prefixe}${Math.max(0, ...n) + 1}`;
}
