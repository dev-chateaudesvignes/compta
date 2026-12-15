/**
 * Écran Achats (maquette Achats.dc.html) et formulaires Nouvel / Modifier achat (NouvelAchat.dc.html,
 * ModifierAchat.dc.html) : calculs d'affichage. TypeScript pur : ni React ni Airtable. Montants en €.
 *
 * Une FACTURE = les lignes d'Achats de même `Clé facture` (schema.md « Calculs côté app ») ; une ligne sans clé est
 * une facture à elle seule. L'historique importé a une clé par ligne (« 2425-001 ») : une facture = une ligne.
 *
 * API de l'écran :
 * - `construireAchats({ achats, campagne })` → groupes de gauche (« Tous les achats », « Achats d'intrants » par
 *   famille, « Autres achats » : Travaux, Frais généraux) avec leur montant, et toutes les factures de la campagne.
 *   Entrées : les lignes d'Achats de LA campagne affichée.
 * - `listerFactures(ecran, { filtre, recherche, tri })` → lignes du tableau (filtre = clé d'un groupe ou « tous »),
 *   titre, colonne « Dont <famille> (€) ». `TRIS` : options de la liste « Trier ».
 * - `texteNombreFactures(n)`, `afficherNombre` (de livraisons.ts) pour les textes.
 * - Tableau de stock sous la liste : `stockDeLaFamille` (stock.ts).
 * API des formulaires :
 * - `FAMILLES_FORMULAIRE`, `aUnCatalogue(famille)`, `uniteProposee(type, famille, uniteProduit)`.
 * - `montantTotalLigne(produit, taxes, type)` → produit + taxes (intrants), au centime.
 * - `repartitionNecessaire(ligne)` → la ligne a-t-elle un « Usage par culture » ?
 * - `culturesAchat(synthese)` / `culturesCocheesParDefaut(type, cultures)`.
 * - `repartirAchat({ montantEur, mode, cultures, cochees, saisies })` → parts par culture (prorata des surfaces au
 *   centime, reste sur la dernière culture), « Reste à répartir », erreur.
 * - `erreursAchat(saisie)` → cases en rouge, nombre d'erreurs, contrôle du total de la facture ; `bandeauErreursAchat`.
 * - `achatPourFormulaire(cle, achats, usages, synthese)` → valeurs de départ de « Modifier l'achat ».
 * - `prochaineCleFacture(anneeRecolte, achats)` → clé d'une nouvelle facture saisie dans l'app.
 *
 * Données imparfaites (convention de synthese.ts / livraisons.ts) : une valeur « à vérifier » donne une cellule
 * `{ valeur: null, aVerifier: true }` et rend « à vérifier » les totaux qui en dépendent. Rien ne plante.
 * Un achat sans date est normal (historique, décision « Pas de fausse date » du 07/12).
 */
import { normaliser, proposerTextes } from "./recherche";
import { dateFr, estAVerifier, nombre, somme, type Cellule, type ChampsAVerifier, type Texte } from "./livraisons";
import { auCentime, montantLigne } from "./stock";

import { auPlusFortReste } from "./prorata";
export { lireNombreFr, afficherNombre } from "./livraisons";
export type { Cellule, Texte };

// ---------- Référentiels (noms = options Airtable) ----------

export const TYPES_ACHAT = ["Intrants", "Travaux", "Frais généraux", "Report stock"] as const;
export type TypeAchat = (typeof TYPES_ACHAT)[number];
/** Types d'une ligne saisie dans le formulaire (le report se fait dans Nouvelle campagne). */
export const TYPES_FORMULAIRE = ["Intrants", "Travaux", "Frais généraux"] as const;
export type TypeFormulaire = (typeof TYPES_FORMULAIRE)[number];

/** Familles d'intrants, ordre de l'app (decisions.md « Intrants — familles »). */
export const FAMILLES_INTRANTS = [
  "Engrais",
  "Composts / fientes",
  "Semences",
  "Désherbants",
  "Fongicides",
  "Insecticides",
  "Antilimaces",
  "Autres phytos",
  "Adjuvants",
  "Régulateurs",
  "Glyphosate",
  "Oligos",
  "CaO-MgO / analyse terre",
  "Divers à répartir",
  "Divers",
  "Assurance grêle",
] as const;
export const FAMILLES_TRAVAUX = [
  "Travail du sol",
  "Autres travaux",
  "Travaux divers à répartir",
  "Bonus TSA",
  "Clause gasoil",
  "Récolte",
] as const;
export const FAMILLES_FRAIS_GENERAUX = [
  "MSA",
  "Fermages / baux",
  "Assurances",
  "Téléphone / internet",
  "Centre comptable",
  "Taxes / AFR",
  "Impôts",
  "Divers frais généraux",
] as const;
export const HORS_CULTURE = "Hors culture";
export const BONUS_TSA = "Bonus TSA";

/** Familles proposées dans le formulaire, par type (maquette ; « Hors culture » n'y est pas). */
export const FAMILLES_FORMULAIRE: Record<TypeFormulaire, readonly string[]> = {
  Intrants: FAMILLES_INTRANTS,
  Travaux: FAMILLES_TRAVAUX,
  "Frais généraux": FAMILLES_FRAIS_GENERAUX,
};

/** Familles sans catalogue Produits : libellé libre (decisions.md 27/11, Achats). */
const SANS_CATALOGUE = new Set(["Divers à répartir", "Divers", "Assurance grêle"]);
export const aUnCatalogue = (type: string, famille: string) =>
  type === "Intrants" && (FAMILLES_INTRANTS as readonly string[]).includes(famille) && !SANS_CATALOGUE.has(famille);

/** Unité par défaut d'une famille (maquette), quand le produit n'en donne pas. */
const UNITES: Record<string, string> = {
  Engrais: "kg",
  "Composts / fientes": "t",
  Semences: "dose",
  Désherbants: "l",
  Fongicides: "l",
  Insecticides: "l",
  Antilimaces: "kg",
  "Autres phytos": "l",
  Adjuvants: "l",
  Régulateurs: "l",
  Glyphosate: "l",
  Oligos: "kg",
  "CaO-MgO / analyse terre": "t",
  "Travail du sol": "ha",
  "Autres travaux": "ha",
  Récolte: "ha",
};
/** Unité de la quantité : celle du produit (catalogue), sinon celle de la famille, sinon « » (affiché « — »). */
export const uniteProposee = (famille: string, uniteProduit?: string | null) => uniteProduit || UNITES[famille] || "";

// ---------- Entrées (mêmes clés que les schémas de lecture) ----------

/** Une ligne d'achat : schéma `achats`. */
export type AchatCalc = ChampsAVerifier & {
  id: string;
  libelle?: string;
  /** ISO aaaa-mm-jj. */
  date?: string;
  fournisseur?: string;
  numeroFacture?: string;
  cleFacture?: string;
  campagne?: string;
  type?: string;
  famille?: string;
  stockProduit?: string;
  quantite?: number;
  montantProduitEur?: number;
  taxesEur?: number;
  /** Formule produit + taxes. */
  montantTotal?: number;
  totalFactureEur?: number;
  destination?: string;
  reparti?: number;
  resteARepartir?: number;
  stockAu3006Qte?: number;
  stockAu3006Eur?: number;
  usages?: readonly string[];
  note?: string;
};

/** Un usage (part d'un achat pour une culture) : schéma `usages`. */
export type UsageAchatCalc = ChampsAVerifier & {
  id: string;
  achat?: string;
  synthese?: string;
  montantEur?: number;
  mode?: string;
  quantite?: number;
};

/** Une ligne Synthèse (culture × campagne) : schéma `synthese`. */
export type SyntheseAchatCalc = ChampsAVerifier & {
  id: string;
  nomCulture?: string;
  couleur?: string;
  ordre?: number;
  /** Décochée = Jachère (exclue du prorata des intrants et travaux). */
  seLivre?: boolean;
  surfacePacHa?: number;
};

// ---------- Outils ----------

const vide: Cellule = { valeur: null, aVerifier: false };
const aVerif: Cellule = { valeur: null, aVerifier: true };
const val = (valeur: number | null): Cellule => ({ valeur, aVerifier: false });
const texte = (valeur: string | null | undefined): Texte => ({ valeur: valeur || null, aVerifier: false });
const texteAVerif: Texte = { valeur: null, aVerifier: true };
const cts = (x: number) => Math.sign(x) * Math.round(Math.abs(x) * 100);

/** Minuscules sans accents, pour la recherche (défini dans recherche.ts). */
export { normaliser };

// ---------- Groupes (filtres de gauche) ----------

/** Clé d'un groupe : nom de la famille (intrants), « Travaux », « Frais généraux », ou « à vérifier ». */
export const A_VERIFIER = "à vérifier";
export const TOUS = "tous";

/** Groupe d'une ligne : intrants et report par famille ; travaux et frais généraux par type (maquette). */
export function groupeDeLigne(a: AchatCalc): string {
  if (estAVerifier(a, "type") || estAVerifier(a, "famille")) return A_VERIFIER;
  if (a.type === "Travaux" || a.type === "Frais généraux") return a.type;
  if (a.type === "Intrants" || a.type === "Report stock") {
    const f = a.famille ?? "";
    return (FAMILLES_INTRANTS as readonly string[]).includes(f) || f === HORS_CULTURE ? f : A_VERIFIER;
  }
  return A_VERIFIER;
}

export type GroupeAchats = {
  /** Clé du filtre. */
  cle: string;
  libelle: string;
  /** Montant acheté sur la campagne (lignes « Report stock » exclues). */
  totalEur: Cellule;
  /** Stock reporté de la campagne précédente (lignes « Report stock ») : information, hors total. */
  reportEur: Cellule;
  nbLignes: number;
  /** Famille « Hors culture » : jamais répartie, hors résultat. */
  horsResultat: boolean;
};

// ---------- Lignes et factures ----------

export type LigneAchat = {
  id: string;
  libelle: Texte;
  type: Texte;
  famille: Texte;
  groupe: string;
  quantite: Cellule;
  montantProduitEur: Cellule;
  taxesEur: Cellule;
  /** Montant total de la ligne (produit + taxes). */
  montantEur: Cellule;
  destination: string | null;
  /** `Reste à répartir` d'Airtable. */
  resteARepartirEur: Cellule;
  /**
   * Reste à répartir ≠ 0 sur une ligne qui doit être entièrement répartie (travaux, frais généraux, intrants en
   * usage immédiat) ; jamais pour Bonus TSA, Hors culture, Report stock ni « Mis en stock » (le stock se répartit
   * par les sorties).
   */
  resteAnormal: boolean;
  estReport: boolean;
  aVerifier: boolean;
  source: AchatCalc;
};

export type Facture = {
  /** Clé facture (ou ID de la ligne si la clé manque). */
  cle: string;
  cleFacture: string | null;
  /** ISO ; null = sans date ; « à vérifier » si les lignes n'ont pas la même date. */
  date: Texte;
  dateFr: Texte;
  /** Fournisseur / libellé de l'en-tête ; à défaut libellé de la 1re ligne. */
  libelle: Texte;
  numeroFacture: string | null;
  lignes: LigneAchat[];
  /** Types présents, dans l'ordre des lignes (pastilles de la colonne Contenu). */
  types: string[];
  /** Σ montants des lignes (colonne « Total facture (€) » de la maquette). */
  totalEur: Cellule;
  /** `Total facture` saisi (montant imprimé) ; écart = imprimé − Σ lignes. */
  totalImprimeEur: Cellule;
  ecartTotalEur: Cellule;
  /** « 3 lignes : a · b · c … » ; vide pour une facture d'une ligne. */
  contenu: string;
  groupes: string[];
  /** Facture de report de stock : ni Modifier ni Supprimer ici (écran Report de stock à venir). */
  estReport: boolean;
  action: { modifier: boolean; supprimer: boolean };
  aVerifier: boolean;
};

const MIS_EN_STOCK = "Mis en stock";

function ligne(a: AchatCalc): LigneAchat {
  const groupe = groupeDeLigne(a);
  const typeOk = !estAVerifier(a, "type") && (TYPES_ACHAT as readonly string[]).includes(a.type ?? "");
  const familleOk = !estAVerifier(a, "famille") && !!a.famille;
  const montantEur = montantLigne(a);
  const resteARepartirEur = nombre(a, "resteARepartir");
  const estReport = a.type === "Report stock";
  const doitEtreReparti =
    !estReport &&
    a.famille !== BONUS_TSA &&
    a.famille !== HORS_CULTURE &&
    !(a.type === "Intrants" && (a.destination === MIS_EN_STOCK || (!a.destination && a.stockProduit)));
  const resteAnormal =
    doitEtreReparti && (resteARepartirEur.aVerifier || Math.abs(resteARepartirEur.valeur ?? 0) >= 0.005);
  const libelle = estAVerifier(a, "libelle") ? texteAVerif : texte(a.libelle);
  return {
    id: a.id,
    libelle,
    type: typeOk ? texte(a.type) : texteAVerif,
    famille: familleOk ? texte(a.famille) : texteAVerif,
    groupe,
    quantite: nombre(a, "quantite"),
    montantProduitEur: nombre(a, "montantProduitEur"),
    taxesEur: nombre(a, "taxesEur"),
    montantEur,
    destination: estAVerifier(a, "destination") ? null : (a.destination ?? null),
    resteARepartirEur,
    resteAnormal,
    estReport,
    aVerifier:
      a.aVerifier.length > 0 || !typeOk || !familleOk || groupe === A_VERIFIER || montantEur.aVerifier || resteAnormal,
    source: a,
  };
}

/** Valeur commune des lignes ; « à vérifier » si elles diffèrent (en-tête répété). */
function commun(lignes: readonly AchatCalc[], cle: "date" | "fournisseur" | "numeroFacture"): Texte {
  if (lignes.some((a) => estAVerifier(a, cle))) return texteAVerif;
  const valeurs = new Set(lignes.map((a) => a[cle] || ""));
  if (valeurs.size > 1) return texteAVerif;
  return texte([...valeurs][0]);
}

function facture(cle: string, sources: AchatCalc[]): Facture {
  const lignes = sources.map(ligne);
  const date = commun(sources, "date");
  const fournisseur = commun(sources, "fournisseur");
  const numero = commun(sources, "numeroFacture");
  const libelle: Texte = fournisseur.valeur ? fournisseur : lignes[0].libelle;
  const totalEur = somme(lignes.map((l) => l.montantEur));
  // Total imprimé : même valeur sur toutes les lignes ; sinon à vérifier.
  const imprimes = new Set(
    sources.map((a) => (estAVerifier(a, "totalFactureEur") ? NaN : (a.totalFactureEur ?? null))),
  );
  const imprime = imprimes.size === 1 ? [...imprimes][0] : NaN;
  const totalImprimeEur: Cellule = Number.isNaN(imprime) ? aVerif : imprime === null ? vide : val(imprime);
  const ecartTotalEur: Cellule =
    totalImprimeEur.aVerifier || totalEur.aVerifier
      ? aVerif
      : totalImprimeEur.valeur === null
        ? vide
        : val((cts(totalImprimeEur.valeur) - cts(totalEur.valeur ?? 0)) / 100);
  const noms = lignes.map((l) => l.libelle.valeur ?? A_VERIFIER);
  const estReport = lignes.some((l) => l.estReport);
  const cleFacture = sources[0].cleFacture && !estAVerifier(sources[0], "cleFacture") ? sources[0].cleFacture : null;
  return {
    cle,
    cleFacture,
    date,
    dateFr: dateFr(date),
    libelle,
    numeroFacture: numero.valeur,
    lignes,
    types: [...new Set(lignes.map((l) => l.type.valeur ?? A_VERIFIER))],
    totalEur,
    totalImprimeEur,
    ecartTotalEur,
    contenu:
      lignes.length === 1
        ? ""
        : `${lignes.length} lignes : ${noms.slice(0, 3).join(" · ")}${noms.length > 3 ? " …" : ""}`,
    groupes: [...new Set(lignes.map((l) => l.groupe))],
    estReport,
    action: { modifier: !estReport, supprimer: !estReport },
    aVerifier:
      lignes.some((l) => l.aVerifier) ||
      date.aVerifier ||
      libelle.aVerifier ||
      numero.aVerifier ||
      ecartTotalEur.aVerifier ||
      (ecartTotalEur.valeur ?? 0) !== 0,
  };
}

// ---------- Écran ----------

export type EcranAchats = {
  /** « Tous les achats » : Σ des groupes (report exclu). */
  tous: GroupeAchats;
  /** 16 familles dans l'ordre de l'app, puis « Hors culture » s'il y en a. */
  intrants: GroupeAchats[];
  /** Travaux, Frais généraux. */
  autres: GroupeAchats[];
  /** Lignes de type ou famille inconnus (base modifiée à la main) ; null s'il n'y en a pas. */
  aVerifier: GroupeAchats | null;
  /** Toutes les factures de la campagne, triées par date récente d'abord. */
  factures: Facture[];
  /** Lignes dont le reste à répartir est anormal. */
  nbResteARepartir: number;
};

function groupe(cle: string, libelle: string, lignes: readonly LigneAchat[]): GroupeAchats {
  const du = lignes.filter((l) => l.groupe === cle);
  return {
    cle,
    libelle,
    totalEur: somme(du.filter((l) => !l.estReport).map((l) => l.montantEur)),
    reportEur: somme(du.filter((l) => l.estReport).map((l) => l.montantEur)),
    nbLignes: du.length,
    horsResultat: cle === HORS_CULTURE,
  };
}

export function construireAchats(entree: { achats: readonly AchatCalc[] }): EcranAchats {
  const parCle = new Map<string, AchatCalc[]>();
  for (const a of entree.achats) {
    const cle = a.cleFacture && !estAVerifier(a, "cleFacture") ? a.cleFacture : a.id;
    parCle.set(cle, [...(parCle.get(cle) ?? []), a]);
  }
  const factures = [...parCle].map(([cle, ls]) => facture(cle, ls));
  const lignes = factures.flatMap((f) => f.lignes);

  const intrants = FAMILLES_INTRANTS.map((f) => groupe(f, f, lignes));
  if (lignes.some((l) => l.groupe === HORS_CULTURE)) intrants.push(groupe(HORS_CULTURE, HORS_CULTURE, lignes));
  const autres = [groupe("Travaux", "Travaux", lignes), groupe("Frais généraux", "Frais généraux", lignes)];
  const aVerifier = lignes.some((l) => l.groupe === A_VERIFIER) ? groupe(A_VERIFIER, "À vérifier", lignes) : null;
  const tousLesGroupes = [...intrants, ...autres, ...(aVerifier ? [aVerifier] : [])];

  return {
    tous: {
      cle: TOUS,
      libelle: "Tous les achats",
      totalEur: somme(tousLesGroupes.map((g) => g.totalEur)),
      reportEur: somme(tousLesGroupes.map((g) => g.reportEur)),
      nbLignes: lignes.length,
      horsResultat: false,
    },
    intrants,
    autres,
    aVerifier,
    factures: trier(factures, "date-desc"),
    nbResteARepartir: lignes.filter((l) => l.resteAnormal).length,
  };
}

// ---------- Liste : filtre, recherche, tri ----------

export const TRIS = [
  { cle: "date-desc", libelle: "Date (récent d’abord)" },
  { cle: "date-asc", libelle: "Date (ancien d’abord)" },
  { cle: "montant-desc", libelle: "Montant (plus grand d’abord)" },
  { cle: "montant-asc", libelle: "Montant (plus petit d’abord)" },
  { cle: "libelle", libelle: "Libellé (A → Z)" },
  { cle: "famille", libelle: "Famille" },
] as const;
export type Tri = (typeof TRIS)[number]["cle"];
/** Filtre de départ de la maquette. */
export const FILTRE_PAR_DEFAUT = "Engrais";

const parCle = (a: Facture, b: Facture) => a.cle.localeCompare(b.cle, "fr", { numeric: true });
const libelleDe = (f: Facture) => f.libelle.valeur ?? "";
const montantDe = (f: Facture) => f.totalEur.valeur ?? 0;
const familleDe = (f: Facture) => {
  const l = f.lignes[0];
  return l.groupe === A_VERIFIER ? "À vérifier" : l.groupe;
};

/** Tri de la maquette ; sans date toujours à la fin ; à égalité, ordre des clés facture. */
export function trier(factures: readonly Facture[], tri: Tri): Facture[] {
  const date = (dir: 1 | -1) => (a: Facture, b: Facture) => {
    const p = a.date.valeur;
    const q = b.date.valeur;
    if (p === q) return 0;
    if (p === null) return 1;
    if (q === null) return -1;
    return dir * p.localeCompare(q);
  };
  const cmp: Record<Tri, (a: Facture, b: Facture) => number> = {
    "date-desc": date(-1),
    "date-asc": date(1),
    "montant-desc": (a, b) => montantDe(b) - montantDe(a),
    "montant-asc": (a, b) => montantDe(a) - montantDe(b),
    libelle: (a, b) => libelleDe(a).localeCompare(libelleDe(b), "fr"),
    famille: (a, b) => familleDe(a).localeCompare(familleDe(b), "fr") || libelleDe(a).localeCompare(libelleDe(b), "fr"),
  };
  const c = cmp[tri] ?? cmp["date-desc"];
  return [...factures].sort((a, b) => c(a, b) || parCle(a, b));
}

/** La facture contient-elle le texte cherché (libellé / fournisseur, n° de facture, libellés des lignes) ? */
export function correspond(f: Facture, recherche: string): boolean {
  const q = normaliser(recherche.trim());
  if (!q) return true;
  const textes = [f.libelle.valeur, f.numeroFacture, ...f.lignes.map((l) => l.libelle.valeur)];
  return textes.some((t) => t && normaliser(t).includes(q));
}

/** Propositions du menu déroulant de la recherche : libellés des factures données (la famille choisie). */
export function suggestionsFactures(factures: readonly Facture[], saisie: string, n?: number): string[] {
  return proposerTextes(
    factures.map((f) => (f.libelle.aVerifier ? null : f.libelle.valeur)),
    saisie,
    n,
  );
}

export type LigneListe = {
  facture: Facture;
  /** Colonne « Dont <famille> (€) » : Σ des lignes du groupe filtré ; vide pour « Tous ». */
  dontEur: Cellule;
};

export type ListeFactures = {
  /** « Toutes les factures » ou « Factures : Engrais ». */
  titre: string;
  /** En-tête de la colonne « Dont engrais (€) » ; null pour « Tous ». */
  colonneDont: string | null;
  lignes: LigneListe[];
  /** Le tableau « Stock : <famille> » est à montrer (famille d'intrants). */
  avecStock: boolean;
};

export function listerFactures(
  ecran: EcranAchats,
  options: { filtre: string; recherche?: string; tri?: Tri },
): ListeFactures {
  const { filtre } = options;
  const tous = filtre === TOUS;
  const groupes = [...ecran.intrants, ...ecran.autres, ...(ecran.aVerifier ? [ecran.aVerifier] : [])];
  const g = groupes.find((x) => x.cle === filtre);
  const factures = trier(
    ecran.factures.filter((f) => (tous || f.groupes.includes(filtre)) && correspond(f, options.recherche ?? "")),
    options.tri ?? "date-desc",
  );
  const libelle = g?.libelle ?? filtre;
  return {
    titre: tous ? "Toutes les factures" : `Factures : ${libelle}`,
    colonneDont: tous ? null : `Dont ${libelle.toLowerCase()} (€)`,
    lignes: factures.map((facture) => ({
      facture,
      dontEur: tous ? vide : somme(facture.lignes.filter((l) => l.groupe === filtre).map((l) => l.montantEur)),
    })),
    avecStock: (FAMILLES_INTRANTS as readonly string[]).includes(filtre),
  };
}

/** « 1 facture », « 12 factures », « aucune facture ». */
export function texteNombreFactures(n: number): string {
  return n === 0 ? "aucune facture" : `${n} facture${n > 1 ? "s" : ""}`;
}

// ---------- Formulaire : ligne ----------

/** Montant total d'une ligne = produit + taxes (intrants seulement ; taxes vides = 0), au centime. */
export function montantTotalLigne(produit: number | null, taxes: number | null, type: TypeFormulaire): number | null {
  if (produit === null) return null;
  return auCentime(produit + (type === "Intrants" ? (taxes ?? 0) : 0));
}

/**
 * La ligne a-t-elle un « Usage par culture » ? Travaux et frais généraux toujours, intrants en usage immédiat ;
 * jamais le Bonus TSA ni « Hors culture » (toujours hors culture, décision du 04/12) ; « Mis en stock » : non.
 */
export function repartitionNecessaire(l: {
  type: TypeFormulaire;
  famille: string;
  destination?: string | null;
}): boolean {
  if (l.famille === BONUS_TSA || l.famille === HORS_CULTURE) return false;
  if (l.type === "Intrants") return l.destination === "Usage immédiat";
  return true;
}

export type CultureAchat = {
  syntheseId: string;
  nom: string;
  couleur: string;
  surfaceHa: number | null;
  jachere: boolean;
};

/** Cultures de la campagne (surface PAC > 0, ou surface à vérifier), ordre `Cultures.Ordre` puis nom. */
export function culturesAchat(synthese: readonly SyntheseAchatCalc[]): CultureAchat[] {
  return synthese
    .filter((s) => (s.surfacePacHa ?? 0) > 0 || estAVerifier(s, "surfacePacHa"))
    .sort((a, b) => (a.ordre ?? 999) - (b.ordre ?? 999) || (a.nomCulture ?? "").localeCompare(b.nomCulture ?? "", "fr"))
    .map((s) => ({
      syntheseId: s.id,
      nom: s.nomCulture && !estAVerifier(s, "nomCulture") ? s.nomCulture : A_VERIFIER,
      couleur: s.couleur && !estAVerifier(s, "couleur") ? s.couleur : "#6B7280",
      surfaceHa: estAVerifier(s, "surfacePacHa") ? null : (s.surfacePacHa ?? null),
      jachere: s.seLivre === false,
    }));
}

/** Cochées par défaut : toutes pour les frais généraux, toutes hors jachère sinon (decisions.md 27/11). */
export function culturesCocheesParDefaut(type: TypeFormulaire, cultures: readonly CultureAchat[]): string[] {
  return cultures.filter((c) => type === "Frais généraux" || !c.jachere).map((c) => c.syntheseId);
}

export type PartAchat = {
  syntheseId: string;
  cochee: boolean;
  /** Valeur grise : € (mode « eur ») ou % (mode « pct ») ; null sans montant. 0 pour une culture non cochée. */
  proposee: number | null;
  /** Montant retenu pour la culture, au centime (ce qui sera écrit dans Usages.Montant). */
  montantEur: number;
  /** Part en % du montant de la ligne ; null sans montant. */
  pct: number | null;
  saisie: boolean;
  /** `Usages.Mode` : « Saisi » si tapé, sinon « Prorata surfaces ». */
  mode: "Saisi" | "Prorata surfaces";
};

export type RepartitionAchat = {
  parts: PartAchat[];
  totalEur: number;
  /** Montant − Σ parts, au centime ; 0 sans montant. */
  resteEur: number;
  /** Σ des % (mode pct). */
  totalPct: number;
  /** « aucune-culture » : rien de coché ; « reste » : la répartition ne tombe pas juste. Null si correct ou sans montant. */
  erreur: "aucune-culture" | "negatif" | "reste" | null;
  /** Texte sous le bloc (maquette). */
  message: string;
};

/**
 * Usage par culture d'une ligne (maquette NouvelAchat, decisions.md 27/11, confirmée par Nardis le 10/12) : sans
 * saisie, les cultures cochées se partagent le montant au prorata de leur surface, arrondi au centime, la dernière
 * (ordre des cultures) prenant le reste ; calcul en centimes, valable pour un avoir (montant négatif). DÈS QU'UNE
 * culture est saisie à la main, les autres cultures cochées passent à 0 (pas de prorata du reste) : le « Reste à
 * répartir » montre ce qui manque.
 * Mode « pct » : les saisies sont des % du montant ; si elles font 100 %, l'arrondi au centime va sur la dernière
 * culture saisie (Σ = montant).
 * Une part de signe contraire au montant est refusée (décision du 15/12/2026) ; un avoir a des parts négatives.
 */
export function repartirAchat(entree: {
  montantEur: number | null;
  mode: "eur" | "pct";
  cultures: readonly { syntheseId: string; surfaceHa: number | null }[];
  cochees: readonly string[];
  /** Valeurs tapées par culture (€ ou %, selon le mode) ; null / absent = non saisi. */
  saisies: Readonly<Record<string, number | null | undefined>>;
}): RepartitionAchat {
  const { montantEur: m, mode, cultures } = entree;
  const cochees = new Set(entree.cochees);
  const actives = cultures.filter((c) => cochees.has(c.syntheseId));
  const saisie = (id: string) => {
    const v = entree.saisies[id];
    return cochees.has(id) && typeof v === "number" && Number.isFinite(v) ? v : null;
  };
  const mCts = m === null ? 0 : cts(m);

  // Saisies en centimes.
  const saisiesCts = new Map<string, number>();
  for (const c of actives) {
    const s = saisie(c.syntheseId);
    if (s !== null) saisiesCts.set(c.syntheseId, mode === "pct" ? cts(((m ?? 0) * s) / 100) : cts(s));
  }
  const libres = actives.filter((c) => !saisiesCts.has(c.syntheseId));
  const sommeSaisies = (ids: Iterable<number>) => [...ids].reduce((a, x) => a + x, 0);
  if (mode === "pct" && saisiesCts.size) {
    const totalPct = actives.reduce((a, c) => a + (saisie(c.syntheseId) ?? 0), 0);
    if (Math.abs(totalPct - 100) < 1e-9) {
      const derniere = [...saisiesCts.keys()].at(-1)!;
      saisiesCts.set(derniere, (saisiesCts.get(derniere) ?? 0) + mCts - sommeSaisies(saisiesCts.values()));
    }
  }

  const aPartager = mCts - sommeSaisies(saisiesCts.values());
  // Prorata seulement sans aucune saisie (décision du 27/11) : sinon les cultures non saisies restent à 0.
  const memeSigne = saisiesCts.size === 0 && aPartager !== 0 && Math.sign(aPartager) === Math.sign(mCts);
  const haLibres = libres.reduce((a, c) => a + (c.surfaceHa ?? 0), 0);
  const proposeesCts = new Map<string, number>();
  let acc = 0;
  libres.forEach((c, i) => {
    let v = 0;
    if (memeSigne) {
      v =
        i === libres.length - 1
          ? aPartager - acc
          : haLibres > 0
            ? cts(((aPartager / 100) * (c.surfaceHa ?? 0)) / haLibres)
            : 0;
    }
    proposeesCts.set(c.syntheseId, v);
    acc += v;
  });
  // Quelques centimes sur beaucoup de cultures : les arrondis donneraient une part de signe contraire.
  if (memeSigne && [...proposeesCts.values()].some((v) => v * mCts < 0)) {
    const v = auPlusFortReste(aPartager, libres.map((c) => c.surfaceHa ?? 0));
    libres.forEach((c, i) => proposeesCts.set(c.syntheseId, v[i]));
  }

  const parts = cultures.map((c): PartAchat => {
    const cochee = cochees.has(c.syntheseId);
    const s = saisiesCts.get(c.syntheseId);
    const montantCts = cochee ? (s ?? proposeesCts.get(c.syntheseId) ?? 0) : 0;
    const p = proposeesCts.get(c.syntheseId);
    const proposeeCts = cochee && p !== undefined ? p : 0;
    return {
      syntheseId: c.syntheseId,
      cochee,
      proposee: m === null ? null : mode === "pct" ? (m ? (proposeeCts / mCts) * 100 : 0) : proposeeCts / 100,
      montantEur: montantCts / 100,
      pct: m ? (montantCts / mCts) * 100 : null,
      saisie: s !== undefined,
      mode: s !== undefined ? "Saisi" : "Prorata surfaces",
    };
  });

  const totalCts = parts.reduce((a, p) => a + cts(p.montantEur), 0);
  const resteEur = m === null ? 0 : (mCts - totalCts) / 100;
  const totalPct =
    mode === "pct"
      ? parts.reduce((a, p) => a + (p.saisie ? (saisie(p.syntheseId) ?? 0) : (p.proposee ?? 0)), 0)
      : parts.reduce((a, p) => a + (p.pct ?? 0), 0);
  let erreur: RepartitionAchat["erreur"] = null;
  if (!actives.length) erreur = "aucune-culture";
  else if (parts.some((p) => cts(p.montantEur) * mCts < 0)) erreur = "negatif";
  else if (m !== null && resteEur !== 0) erreur = "reste";
  const message =
    erreur === "aucune-culture"
      ? "Cochez au moins une culture"
      : erreur === "negatif"
        ? mCts < 0
          ? "Une part d'avoir ne peut pas être positive"
          : "Une part ne peut pas être négative"
        : erreur === "reste"
          ? mode === "pct"
            ? `Total : ${totalPct.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % au lieu de 100 %`
            : `Reste à répartir : ${resteEur.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
          : "✓ Tout est réparti";
  return { parts, totalEur: totalCts / 100, resteEur, totalPct, erreur, message };
}

// ---------- Formulaire : erreurs ----------

export type SaisieLigneAchat = {
  type: TypeFormulaire;
  famille: string;
  /** ID du produit du catalogue (familles avec catalogue). */
  produit?: string | null;
  /** Libellé libre (familles sans catalogue, travaux, frais généraux). */
  libelle?: string | null;
  quantite?: number | null;
  montantProduitEur: number | null;
  taxesEur?: number | null;
  destination?: "Mis en stock" | "Usage immédiat" | null;
  /** Répartition calculée par `repartirAchat` (null si la ligne n'en a pas). */
  repartition?: RepartitionAchat | null;
};

export type SaisieAchat = {
  /** ISO ou vide. */
  date: string | null;
  /** Fournisseur / libellé de l'en-tête. */
  fournisseur: string | null;
  numeroFacture?: string | null;
  /** Total de la facture (montant imprimé). */
  totalFactureEur: number | null;
  lignes: readonly SaisieLigneAchat[];
};

export type ErreurLigneAchat = "produit" | "libelle" | "montant" | "repartition";
export type ErreursAchat = {
  entete: ("date" | "fournisseur" | "totalFacture")[];
  /** Une entrée par ligne, dans l'ordre (vide = pas d'erreur : pas de point rouge sur l'onglet). */
  lignes: ErreurLigneAchat[][];
  /** Σ montants totaux des lignes, au centime. */
  totalLignesEur: number;
  /** Total imprimé − Σ lignes (null sans total imprimé). */
  ecartTotalEur: number | null;
  /** Contrôle sous « Total de la facture » (maquette). */
  controleTotal: "a-indiquer" | "egal" | "ecart";
  nombre: number;
};

/**
 * Erreurs au clic sur Enregistrer (decisions.md 27/11 « Erreurs de saisie », maquette) : date ; fournisseur /
 * libellé ; total de la facture vide, à 0 ou différent de Σ lignes (une seule erreur) ; par ligne : produit
 * (famille avec catalogue) ou libellé, montant vide ou 0 (un avoir négatif est accepté), répartition qui ne tombe
 * pas juste. Quantité et taxes facultatives.
 */
export function erreursAchat(s: SaisieAchat): ErreursAchat {
  const totalCts = s.lignes.reduce(
    (a, l) => a + cts(montantTotalLigne(l.montantProduitEur, l.taxesEur ?? null, l.type) ?? 0),
    0,
  );
  const entete: ErreursAchat["entete"] = [];
  if (!s.date?.trim()) entete.push("date");
  if (!s.fournisseur?.trim()) entete.push("fournisseur");
  const tf = s.totalFactureEur;
  const ecartTotalEur = tf ? (cts(tf) - totalCts) / 100 : null;
  const controleTotal = !tf ? "a-indiquer" : ecartTotalEur !== 0 ? "ecart" : "egal";
  if (controleTotal !== "egal") entete.push("totalFacture");

  const lignes = s.lignes.map((l) => {
    const e: ErreurLigneAchat[] = [];
    if (aUnCatalogue(l.type, l.famille)) {
      if (!l.produit) e.push("produit");
    } else if (!l.libelle?.trim()) e.push("libelle");
    if (!l.montantProduitEur) e.push("montant");
    const avecRepartition = repartitionNecessaire(l);
    if (avecRepartition && l.montantProduitEur !== null && (!l.repartition || l.repartition.erreur))
      e.push("repartition");
    return e;
  });
  return {
    entete,
    lignes,
    totalLignesEur: totalCts / 100,
    ecartTotalEur,
    controleTotal,
    nombre: entete.length + lignes.reduce((a, e) => a + e.length, 0),
  };
}

/** Bandeau rouge (maquette) ; null sans erreur. */
export function bandeauErreursAchat(e: ErreursAchat): string | null {
  if (!e.nombre) return null;
  const ecart = e.controleTotal === "ecart" ? " (le total des lignes ne correspond pas à la facture)" : "";
  return `${e.nombre} ${e.nombre > 1 ? "erreurs" : "erreur"} : corrigez les cases en rouge${ecart}. Les lignes en erreur ont un point rouge.`;
}

/** Texte du contrôle sous « Total de la facture » (maquette). */
export function texteControleTotal(e: ErreursAchat): string {
  if (e.controleTotal === "a-indiquer") return "Total de la facture à indiquer";
  if (e.controleTotal === "ecart") {
    const ecart = -(e.ecartTotalEur ?? 0); // maquette : Σ lignes − total imprimé
    return `✗ Écart avec la facture : ${ecart.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  }
  return "✓ Égal au total de la facture";
}

// ---------- Formulaire : Modifier l'achat ----------

export type LigneAchatExistante = {
  achatId: string;
  type: string | null;
  famille: string | null;
  stockProduitId: string | null;
  libelle: string;
  quantite: number | null;
  montantProduitEur: number | null;
  taxesEur: number | null;
  destination: string | null;
  avecRepartition: boolean;
  /** Cultures cochées : celles qui ont un usage ; aucun usage → cochées par défaut. */
  cochees: string[];
  mode: "eur";
  /** {} si les usages sont exactement le prorata des cultures cochées ; sinon toutes les parts telles qu'en base. */
  saisies: Record<string, number>;
  /** Usages de la ligne par ligne Synthèse (pour mettre à jour / supprimer à l'enregistrement). */
  usagesParSynthese: Record<string, string[]>;
  /** Usages liés à une culture hors de la campagne ou sans culture : à vérifier. */
  usagesHorsCampagne: string[];
};

export type AchatExistant = {
  cle: string;
  date: Texte;
  fournisseur: string;
  numeroFacture: string;
  totalFactureEur: number | null;
  lignes: LigneAchatExistante[];
  /** Facture de report de stock : pas modifiable ici. */
  estReport: boolean;
};

/** Valeurs de départ de « Modifier l'achat » : lignes de même Clé facture (ou la ligne seule si l'ID est donné). */
export function achatPourFormulaire(
  cle: string,
  achats: readonly AchatCalc[],
  usages: readonly UsageAchatCalc[],
  synthese: readonly SyntheseAchatCalc[],
): AchatExistant | null {
  const sources = achats.filter((a) => a.cleFacture === cle || (!a.cleFacture && a.id === cle));
  if (!sources.length) return null;
  const f = facture(cle, sources);
  const cultures = culturesAchat(synthese);
  const ids = new Set(cultures.map((c) => c.syntheseId));

  const lignes = sources.map((a): LigneAchatExistante => {
    const type = (TYPES_FORMULAIRE as readonly string[]).includes(a.type ?? "") ? (a.type as TypeFormulaire) : null;
    const avecRepartition =
      !!type && repartitionNecessaire({ type, famille: a.famille ?? "", destination: a.destination });
    const liesIds = new Set(a.usages ?? []);
    const lies = usages.filter((u) => u.achat === a.id || liesIds.has(u.id));
    const usagesParSynthese: Record<string, string[]> = {};
    const montants: Record<string, number> = {};
    const usagesHorsCampagne: string[] = [];
    for (const u of lies) {
      if (!u.synthese || !ids.has(u.synthese)) {
        usagesHorsCampagne.push(u.id);
        continue;
      }
      (usagesParSynthese[u.synthese] ??= []).push(u.id);
      montants[u.synthese] = (montants[u.synthese] ?? 0) + (u.montantEur ?? 0);
    }
    const avecUsage = cultures.filter((c) => c.syntheseId in usagesParSynthese).map((c) => c.syntheseId);
    const cochees = avecUsage.length || !type ? avecUsage : culturesCocheesParDefaut(type, cultures);
    const montant = montantLigne(a).valeur;
    const prorata = repartirAchat({ montantEur: montant, mode: "eur", cultures, cochees, saisies: {} });
    const estProrata =
      !avecUsage.length ||
      (usagesHorsCampagne.length === 0 &&
        prorata.parts.every((p) => cts(p.montantEur) === cts(montants[p.syntheseId] ?? 0)));
    const saisies: Record<string, number> = {};
    if (!estProrata) for (const id of cochees) saisies[id] = cts(montants[id] ?? 0) / 100;
    return {
      achatId: a.id,
      type: a.type ?? null,
      famille: a.famille ?? null,
      stockProduitId: a.stockProduit ?? null,
      libelle: a.libelle ?? "",
      quantite: a.quantite ?? null,
      montantProduitEur: a.montantProduitEur ?? null,
      taxesEur: a.taxesEur ?? null,
      destination: a.destination ?? null,
      avecRepartition,
      cochees,
      mode: "eur",
      saisies,
      usagesParSynthese,
      usagesHorsCampagne,
    };
  });

  const total = new Set(sources.map((a) => a.totalFactureEur ?? null));
  return {
    cle,
    date: f.date,
    fournisseur: f.libelle.valeur ?? "",
    numeroFacture: f.numeroFacture ?? "",
    totalFactureEur: total.size === 1 ? [...total][0] : null,
    lignes,
    estReport: f.estReport,
  };
}

// ---------- Formulaire : clé d'une nouvelle facture ----------

/**
 * Clé facture d'une facture saisie dans l'app : `AANN-A001`, `AANN-A002`… (AANN = campagne, ex. 2627 pour la
 * récolte 2027). Le « A » évite toute collision avec les clés d'import (`AANN-NNN`, `AANN-R31`) qu'un lot peut
 * encore écrire (upsert sur la clé). Toutes les lignes de la facture reçoivent la même clé.
 */
export function prochaineCleFacture(anneeRecolte: number, achats: readonly { cleFacture?: string }[]): string {
  const aann = `${String((anneeRecolte - 1) % 100).padStart(2, "0")}${String(anneeRecolte % 100).padStart(2, "0")}`;
  const prefixe = `${aann}-A`;
  const n = achats
    .map((a) => a.cleFacture ?? "")
    .filter((c) => c.startsWith(prefixe))
    .map((c) => Number(c.slice(prefixe.length)))
    .filter((x) => Number.isInteger(x));
  return `${prefixe}${String(Math.max(0, ...n) + 1).padStart(3, "0")}`;
}
