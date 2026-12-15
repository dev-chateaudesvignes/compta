/**
 * Stock des intrants (table Stock produit : un produit × une campagne) : calculs d'affichage.
 * TypeScript pur : ni React ni Airtable. Quantités dans l'unité du produit, montants en €.
 *
 * Prix moyen pondéré GLISSANT (coût moyen recalculé après chaque entrée, réponse de Nardis du 10/12 à la question
 * client n° 2). La formule Airtable `Stock produit.Prix moyen pondéré` (moyenne sur la campagne) n'est plus utilisée.
 * `rejouerStock` rejoue les mouvements dans l'ordre chronologique, à partir du stock d'ouverture (qté + valeur) :
 * - entrée (achat « Mis en stock », montant total = produit + taxes) : PMP = (valeur restante + montant) ÷
 *   (qté restante + qté) ; une entrée SANS quantité (avoir, coût, transport) change la valeur restante, pas la qté ;
 * - sortie (usages liés au Stock produit, regroupés par N° sortie) : valeur = qté × PMP courant, au centime ; elle
 *   diminue qté et valeur restantes. Une sortie qui vide le stock emporte toute la valeur restante (pas de centimes
 *   orphelins).
 * - Ordre : date croissante ; le même jour, les entrées avant les sorties ; à date et sens égaux, l'ordre reçu ;
 *   un mouvement sans date passe après tous les autres et rend l'état « à vérifier ».
 * Disponible et valeur disponible = état après le dernier mouvement ; sortie proposée = qté × PMP courant.
 * Campagne close (Statut « Terminée ») dont le Stock produit a un `Stock au 30/06` en base (campagnes importées) :
 * ces valeurs sont prises telles quelles ; sinon le stock au 30/06 est l'état final du rejeu.
 *
 * API :
 * - `rejouerStock({ ouvertureQte, ouvertureEur, mouvements })` → état final, PMP courant, valeur de chaque mouvement.
 * - `mouvementsDuStock(stock, { achats, usages })` → mouvements d'un Stock produit (pour `rejouerStock`).
 * - `recalculerSorties(rejeu, valeursEnBase)` → sorties dont la valeur change après modification d'un mouvement passé.
 * - `etatStock(stock, { achats, usages }, campagne)` → état d'un Stock produit (PMP, disponible, stock au 30/06…).
 * - `stockDeLaFamille({ stocks, achats, usages, campagne, famille })` → tableau « Stock : <famille> » de l'écran Achats
 *   (Produit · Date achat · Acheté (€) · En stock au 30 juin). `stocksDisponibles(...)` → produits proposés dans
 *   Nouvel usage (disponible > 0), triés par nom.
 * - `valeurSortie(quantite, pmp)`, `erreursSortie(quantite, disponible)` → formulaire Nouvel usage.
 * - `propositionsReport(stocksN1, …)` / `valeurReport(proposition, quantite)` → étape « Report de stock » de
 *   Nouvelle campagne ; `controleReport(stocksN1, stocksN)` → contrôle produit par produit (ouverture N = 30/06 N-1).
 *
 * Données imparfaites : une valeur « à vérifier » donne `{ valeur: null, aVerifier: true }` et rend « à vérifier »
 * ce qui en dépend. Un lien vide ou inconnu n'est jamais supposé rempli. Rien ne plante.
 */
import { dateFr, estAVerifier, nombre, somme, type Cellule, type ChampsAVerifier, type Texte } from "./livraisons";

export type { Cellule, Texte };

// ---------- Entrées (mêmes clés que les schémas de lecture) ----------

/** Un Stock produit : schéma `stockProduit`, + nom du produit résolu par la couche données. */
export type StockProduitCalc = ChampsAVerifier & {
  id: string;
  cle?: string;
  produit?: string;
  /** `Produits.Nom` du produit lié (résolu par la couche données). */
  nomProduit?: string;
  campagne?: string;
  famille?: string;
  unite?: string;
  ouvertureQte?: number;
  ouvertureEur?: number;
  acheteQte?: number;
  acheteEur?: number;
  acheteAvecQuantiteEur?: number;
  /** Formule Airtable (moyenne de la campagne) : lue mais plus utilisée par l'app. */
  prixMoyenPondereEurUnite?: number;
  stockAu3006Qte?: number;
  stockAu3006Eur?: number;
  stockAu3006AuPmpEur?: number;
  /** ISO. */
  dernierAchat?: string;
  achats?: readonly string[];
  usages?: readonly string[];
};

/** Ligne d'achat, vue du stock (sous-ensemble du schéma `achats`). */
export type AchatStockCalc = ChampsAVerifier & {
  id: string;
  /** ISO. */
  date?: string;
  type?: string;
  destination?: string;
  stockProduit?: string;
  quantite?: number;
  montantTotal?: number;
  montantProduitEur?: number;
  taxesEur?: number;
};

/** Usage, vu du stock (sous-ensemble du schéma `usages`) : une sortie a un lien Stock produit. */
export type UsageStockCalc = ChampsAVerifier & {
  id: string;
  /** ISO. */
  date?: string;
  stockProduit?: string;
  /** Regroupe les lignes (une par culture) d'une même sortie. */
  numeroSortie?: string;
  quantite?: number;
  montantEur?: number;
};

export type CampagneStockCalc = { nom?: string; statut?: string };

// ---------- Outils ----------

const vide: Cellule = { valeur: null, aVerifier: false };
const aVerif: Cellule = { valeur: null, aVerifier: true };
const val = (valeur: number | null): Cellule => ({ valeur, aVerifier: false });
const texte = (valeur: string | null | undefined): Texte => ({ valeur: valeur || null, aVerifier: false });
const texteAVerif: Texte = { valeur: null, aVerifier: true };

/** Arrondi au centime (symétrique pour les négatifs). */
export const auCentime = (x: number) => (Math.sign(x) * Math.round(Math.abs(x) * 100)) / 100 || 0;
/** Arrondi des quantités (3 décimales en base). */
const auMillieme = (x: number) => Math.round(x * 1000) / 1000 || 0;

/** Montant d'une ligne d'achat : formule `Montant total`, sinon produit + taxes ; rien = « à vérifier ». */
export function montantLigne(a: AchatStockCalc): Cellule {
  const total = nombre(a, "montantTotal");
  if (total.aVerifier || total.valeur !== null) return total;
  const produit = nombre(a, "montantProduitEur");
  if (produit.aVerifier || produit.valeur === null) return aVerif;
  const taxes = nombre(a, "taxesEur");
  return taxes.aVerifier ? aVerif : val(produit.valeur + (taxes.valeur ?? 0));
}

/** Campagne close = Statut « Terminée » : on lit le stock au 30/06. Sinon : disponible calculé. */
export const estClose = (c: CampagneStockCalc | undefined) => c?.statut === "Terminée";

/** « 2024 / 2025 » → « 23/24 » (campagne précédente, pour « report 23/24 »). */
export function campagnePrecedenteCourte(nom: string | undefined): string | null {
  const m = (nom ?? "").match(/^(\d{4})\s*\/\s*(\d{4})$/);
  if (!m) return null;
  const a = Number(m[1]);
  return `${String((a - 1) % 100).padStart(2, "0")}/${String(a % 100).padStart(2, "0")}`;
}

// ---------- Rejeu chronologique (PMP glissant) ----------

export type Mouvement = {
  /** ID de la ligne d'achat, ou N° sortie (sinon ID de l'usage). */
  id: string;
  sens: "entree" | "sortie";
  /** ISO ; null = sans date (placé à la fin, à vérifier). */
  date: string | null;
  /** null : entrée sans quantité (avoir, coût). Une sortie sans quantité est à vérifier. */
  quantite: number | null;
  /** Entrée : montant total (produit + taxes). Ignoré pour une sortie (valeur calculée). */
  montantEur: number | null;
  /** Donnée imparfaite (quantité ou montant à vérifier, destination manquante…). */
  aVerifier?: boolean;
};

export type MouvementRejoue = Mouvement & {
  /** Entrée : montant ; sortie : qté × PMP courant (au centime). */
  valeurEur: number;
  /** PMP après le mouvement (null tant qu'il n'y a pas de quantité en stock). */
  pmpApres: number | null;
  qteApres: number;
  valeurApres: number;
  /** Sortie au-delà du disponible, entrée qui rend la quantité ≤ 0, coût sans stock, mouvement à vérifier. */
  anomalie: "depassement" | "quantite-negative" | "cout-sans-stock" | "a-verifier" | null;
};

export type Rejeu = {
  mouvements: MouvementRejoue[];
  /** Après le dernier mouvement. */
  quantite: number;
  valeurEur: number;
  /** PMP courant (null si rien n'est jamais entré avec une quantité). */
  pmp: number | null;
  aVerifier: boolean;
};

const ordre = (a: Mouvement, b: Mouvement) => {
  if (a.date !== b.date) {
    if (a.date === null) return 1;
    if (b.date === null) return -1;
    return a.date.localeCompare(b.date);
  }
  return (a.sens === "entree" ? 0 : 1) - (b.sens === "entree" ? 0 : 1);
};

/** Rejoue les mouvements d'un Stock produit (ordre et règles : voir l'en-tête du fichier). Pur. */
export function rejouerStock(entree: {
  ouvertureQte: number;
  ouvertureEur: number;
  mouvements: readonly Mouvement[];
}): Rejeu {
  let q = entree.ouvertureQte;
  let v = entree.ouvertureEur;
  let pmp: number | null = q > 0 ? v / q : null;
  let aVerifier = false;
  const tries = [...entree.mouvements].sort(ordre); // tri stable : l'ordre reçu départage
  const mouvements = tries.map((m): MouvementRejoue => {
    let anomalie: MouvementRejoue["anomalie"] = m.aVerifier || m.date === null ? "a-verifier" : null;
    let valeurEur = 0;
    if (m.sens === "entree") {
      valeurEur = m.montantEur ?? 0;
      if (m.quantite === null) {
        // Avoir, coût sans quantité : la valeur change, la quantité non.
        v = auCentime(v + valeurEur);
        if (q > 0) pmp = v / q;
        else anomalie ??= "cout-sans-stock";
      } else {
        const q2 = auMillieme(q + m.quantite);
        v = auCentime(v + valeurEur);
        if (q2 > 0) pmp = v / q2;
        else anomalie ??= "quantite-negative";
        q = q2;
      }
    } else {
      const qs = m.quantite ?? 0;
      if (m.quantite === null) anomalie = "a-verifier";
      if (qs - q > 1e-9) anomalie ??= "depassement";
      // Une sortie qui vide le stock emporte toute la valeur restante.
      valeurEur = qs > 0 && Math.abs(qs - q) < 1e-9 ? v : auCentime(qs * (pmp ?? 0));
      q = auMillieme(q - qs);
      v = auCentime(v - valeurEur);
    }
    if (anomalie) aVerifier = true;
    return { ...m, valeurEur, pmpApres: pmp, qteApres: q, valeurApres: v, anomalie };
  });
  return { mouvements, quantite: q, valeurEur: v, pmp, aVerifier };
}

const MIS_EN_STOCK = "Mis en stock";
const USAGE_IMMEDIAT = "Usage immédiat";

/**
 * Mouvements d'un Stock produit : entrées = lignes « Intrants » liées sauf « Usage immédiat » (une ligne liée sans
 * destination est comptée, à vérifier) ; les lignes « Report stock » sont l'ouverture, pas des mouvements ;
 * sorties = usages liés, regroupés par N° sortie (date = la plus ancienne, quantité = Σ).
 */
export function mouvementsDuStock(
  s: StockProduitCalc,
  liens: { achats: readonly AchatStockCalc[]; usages: readonly UsageStockCalc[] },
): { mouvements: Mouvement[]; lignesSansDestination: number } {
  const idsAchats = new Set(s.achats ?? []);
  const idsUsages = new Set(s.usages ?? []);
  let lignesSansDestination = 0;
  const entrees = liens.achats
    .filter((a) => (a.stockProduit === s.id || idsAchats.has(a.id)) && a.type === "Intrants")
    .filter((a) => a.destination !== USAGE_IMMEDIAT)
    .map((a): Mouvement => {
      const sansDestination = a.destination !== MIS_EN_STOCK;
      if (sansDestination) lignesSansDestination++;
      const q = nombre(a, "quantite");
      const m = montantLigne(a);
      return {
        id: a.id,
        sens: "entree",
        date: estAVerifier(a, "date") ? null : (a.date ?? null),
        quantite: q.valeur,
        montantEur: m.valeur,
        // Sans destination : compté (prudence) et signalé par `lignesSansDestination`, la valeur reste juste.
        aVerifier: q.aVerifier || m.aVerifier || estAVerifier(a, "date"),
      };
    });
  const sorties = new Map<string, Mouvement>();
  for (const u of liens.usages.filter((u) => u.stockProduit === s.id || idsUsages.has(u.id))) {
    const cle = u.numeroSortie || u.id;
    const q = nombre(u, "quantite");
    const date = estAVerifier(u, "date") ? null : (u.date ?? null);
    const prec = sorties.get(cle);
    if (!prec) {
      sorties.set(cle, {
        id: cle,
        sens: "sortie",
        date,
        quantite: q.valeur,
        montantEur: null,
        aVerifier: q.aVerifier || q.valeur === null || estAVerifier(u, "date"),
      });
    } else {
      prec.quantite = (prec.quantite ?? 0) + (q.valeur ?? 0);
      if (date !== prec.date) prec.date = prec.date && date ? (date < prec.date ? date : prec.date) : null;
      prec.aVerifier ||= q.aVerifier || q.valeur === null;
    }
  }
  return { mouvements: [...entrees, ...sorties.values()], lignesSansDestination };
}

export type SortieRecalculee = { id: string; valeurEnBaseEur: number; valeurRecalculeeEur: number };

/**
 * Après modification ou suppression d'un achat / d'une sortie passés : sorties dont la valeur change (rejeu complet
 * comparé aux valeurs en base, Σ `Usages.Montant` par N° sortie). Pur : n'écrit rien.
 */
export function recalculerSorties(rejeu: Rejeu, valeursEnBase: Readonly<Record<string, number>>): SortieRecalculee[] {
  return rejeu.mouvements
    .filter((m) => m.sens === "sortie" && m.id in valeursEnBase)
    .map((m) => ({ id: m.id, valeurEnBaseEur: auCentime(valeursEnBase[m.id]), valeurRecalculeeEur: m.valeurEur }))
    .filter((x) => Math.round(x.valeurEnBaseEur * 100) !== Math.round(x.valeurRecalculeeEur * 100));
}

// ---------- État d'un Stock produit ----------

export type EtatStock = {
  stockProduitId: string;
  produitId: string | null;
  nom: Texte;
  famille: string | null;
  unite: string;
  ouvertureQte: Cellule;
  ouvertureEur: Cellule;
  /** Achats de la campagne (rollup Airtable, toutes lignes « Intrants » liées), en € : colonne Acheté. */
  acheteEur: Cellule;
  /** PMP glissant courant (après le dernier mouvement) ; vide si rien en quantité. */
  pmp: Cellule;
  /** Quantités entrées en stock = ouverture + achats « Mis en stock ». */
  entreesQte: Cellule;
  /** Σ quantités des sorties de stock. */
  sortiesQte: Cellule;
  /** Disponible = quantité après le dernier mouvement. */
  disponibleQte: Cellule;
  /** Valeur restante après le dernier mouvement. */
  disponibleEur: Cellule;
  /** Stock au 30/06 en base (campagnes importées), sinon état final du rejeu. */
  stockAu3006Qte: Cellule;
  stockAu3006Eur: Cellule;
  /** Quantité « en stock » selon la campagne : 30/06 si close, disponible sinon. */
  enStockQte: Cellule;
  enStockEur: Cellule;
  /** Dernier achat (ISO) ; null = seulement du report. */
  dernierAchat: Texte;
  /** Lignes liées sans destination (base modifiée à la main) : comptées comme mises en stock, à vérifier. */
  lignesSansDestination: number;
  rejeu: Rejeu;
  aVerifier: boolean;
};

export function etatStock(
  s: StockProduitCalc,
  liens: { achats: readonly AchatStockCalc[]; usages: readonly UsageStockCalc[] },
  campagne?: CampagneStockCalc,
): EtatStock {
  const ouvertureQte = nombre(s, "ouvertureQte");
  const ouvertureEur = nombre(s, "ouvertureEur");
  const { mouvements, lignesSansDestination } = mouvementsDuStock(s, liens);
  const rejeu = rejouerStock({
    ouvertureQte: ouvertureQte.valeur ?? 0,
    ouvertureEur: ouvertureEur.valeur ?? 0,
    mouvements,
  });
  const ouvertureAVerif = ouvertureQte.aVerifier || ouvertureEur.aVerifier;
  const douteux = ouvertureAVerif || rejeu.aVerifier;
  const cellule = (x: number) => (douteux ? aVerif : val(x));

  const entrees = mouvements.filter((m) => m.sens === "entree").map((m) => m.quantite ?? 0);
  const sorties = mouvements.filter((m) => m.sens === "sortie").map((m) => m.quantite ?? 0);
  const disponibleQte = cellule(rejeu.quantite);
  const disponibleEur = cellule(rejeu.valeurEur);

  // Campagne importée : Stock au 30/06 pris tel quel ; sinon état final du rejeu.
  const base3006 = s.stockAu3006Qte !== undefined || estAVerifier(s, "stockAu3006Qte");
  const stockAu3006Qte = base3006 ? nombre(s, "stockAu3006Qte") : disponibleQte;
  const stockAu3006Eur = base3006 ? nombre(s, "stockAu3006Eur") : disponibleEur;
  const close = estClose(campagne);
  const nom = estAVerifier(s, "produit") || !s.produit || !s.nomProduit ? texteAVerif : texte(s.nomProduit);

  return {
    stockProduitId: s.id,
    produitId: s.produit ?? null,
    nom,
    famille: estAVerifier(s, "famille") ? null : (s.famille ?? null),
    unite: estAVerifier(s, "unite") ? "" : (s.unite ?? ""),
    ouvertureQte,
    ouvertureEur,
    acheteEur: nombre(s, "acheteEur"),
    pmp: douteux ? aVerif : rejeu.pmp === null ? vide : val(rejeu.pmp),
    entreesQte: ouvertureAVerif
      ? aVerif
      : val(auMillieme((ouvertureQte.valeur ?? 0) + entrees.reduce((a, x) => a + x, 0))),
    sortiesQte: rejeu.aVerifier ? aVerif : val(auMillieme(sorties.reduce((a, x) => a + x, 0))),
    disponibleQte,
    disponibleEur,
    stockAu3006Qte,
    stockAu3006Eur,
    enStockQte: close ? stockAu3006Qte : disponibleQte,
    enStockEur: close ? stockAu3006Eur : disponibleEur,
    dernierAchat: estAVerifier(s, "dernierAchat") ? texteAVerif : texte(s.dernierAchat),
    lignesSansDestination,
    rejeu,
    aVerifier: s.aVerifier.length > 0 || nom.aVerifier || douteux || lignesSansDestination > 0,
  };
}

// ---------- Tableau « Stock : <famille> » de l'écran Achats ----------

export type LigneStock = {
  stockProduitId: string;
  produit: Texte;
  unite: string;
  /** Date du dernier achat (jj/mm/aaaa), sinon « report 23/24 » s'il n'y a que du report, sinon null. */
  dateAchat: Texte;
  /** Colonne « Acheté (€) » = ouverture € + achats € de la campagne (la maquette montre le report pour un produit
   *  seulement reporté). Les deux parts sont données à part. */
  acheteEur: Cellule;
  ouvertureEur: Cellule;
  achatsCampagneEur: Cellule;
  /** Colonne « En stock au 30 juin » (campagne close) ou disponible (campagne en cours). */
  enStockQte: Cellule;
  enStockEur: Cellule;
  pmp: Cellule;
  aVerifier: boolean;
  etat: EtatStock;
};

export type TableauStock = {
  famille: string;
  /** « 30/06 » : campagne close, quantités au 30 juin ; « disponible » : campagne en cours. */
  mode: "30/06" | "disponible";
  /** Produits en stock (quantité > 0, ou valeur > 0 sans quantité), triés par nom. Vide = « Rien en stock au 30 juin ». */
  lignes: LigneStock[];
};

const enStock = (e: EtatStock) =>
  e.enStockQte.aVerifier ||
  (e.enStockQte.valeur ?? 0) > 0 ||
  (e.enStockQte.valeur === null && (e.enStockEur.valeur ?? 0) > 0);

const parNom = (a: { nom: Texte }, b: { nom: Texte }) => (a.nom.valeur ?? "￿").localeCompare(b.nom.valeur ?? "￿", "fr");

function etatsDeLaCampagne(entree: {
  stocks: readonly StockProduitCalc[];
  achats: readonly AchatStockCalc[];
  usages: readonly UsageStockCalc[];
  campagne?: CampagneStockCalc;
}): EtatStock[] {
  return entree.stocks.map((s) => etatStock(s, entree, entree.campagne)).sort(parNom);
}

/**
 * Tableau de stock d'une famille d'intrants. Entrées : les Stock produit de LA campagne affichée, ses lignes d'achat
 * et les usages (sorties) liés à ces Stock produit. La famille est celle du produit (lookup), pas celle de la ligne.
 */
export function stockDeLaFamille(entree: {
  stocks: readonly StockProduitCalc[];
  achats: readonly AchatStockCalc[];
  usages: readonly UsageStockCalc[];
  campagne?: CampagneStockCalc;
  famille: string;
}): TableauStock {
  const precedente = campagnePrecedenteCourte(entree.campagne?.nom);
  const lignes = etatsDeLaCampagne(entree)
    .filter((e) => e.famille === entree.famille && enStock(e))
    .map((e): LigneStock => {
      let dateAchat: Texte = dateFr(e.dernierAchat);
      if (
        !e.dernierAchat.aVerifier &&
        e.dernierAchat.valeur === null &&
        (e.ouvertureQte.valeur || e.ouvertureEur.valeur)
      )
        dateAchat = texte(precedente ? `report ${precedente}` : "report");
      return {
        stockProduitId: e.stockProduitId,
        produit: e.nom,
        unite: e.unite,
        dateAchat,
        acheteEur: somme([e.ouvertureEur, e.acheteEur]),
        ouvertureEur: e.ouvertureEur,
        achatsCampagneEur: e.acheteEur,
        enStockQte: e.enStockQte,
        enStockEur: e.enStockEur,
        pmp: e.pmp,
        aVerifier: e.aVerifier,
        etat: e,
      };
    });
  return { famille: entree.famille, mode: estClose(entree.campagne) ? "30/06" : "disponible", lignes };
}

/** Produits proposés dans Nouvel usage (sortie de stock) : disponible > 0, toutes familles, triés par nom. */
export function stocksDisponibles(entree: {
  stocks: readonly StockProduitCalc[];
  achats: readonly AchatStockCalc[];
  usages: readonly UsageStockCalc[];
  campagne?: CampagneStockCalc;
}): EtatStock[] {
  return etatsDeLaCampagne(entree).filter((e) => (e.disponibleQte.valeur ?? 0) > 0);
}

// ---------- Sortie de stock (Nouvel usage) ----------

/** Valeur d'une sortie = quantité × PMP, au centime ; null sans quantité ou sans PMP. */
export function valeurSortie(quantite: number | null, pmp: number | null): number | null {
  if (quantite === null || pmp === null) return null;
  return auCentime(quantite * pmp);
}

export type ErreurSortie = "vide" | "superieure";

/** Quantité sortie : vide ou 0 → « vide » ; au-delà du disponible → « superieure » (decisions.md 27/11, Usages). */
export function erreursSortie(quantite: number | null, disponible: number | null): ErreurSortie | null {
  if (!quantite) return "vide";
  // Tolérance d'arrondi sur les quantités (3 décimales en base).
  if (disponible === null || quantite - disponible > 1e-9) return "superieure";
  return null;
}

// ---------- Report de stock (Nouvelle campagne) ----------

export type PropositionReport = {
  produitId: string;
  stockProduitId: string;
  nom: Texte;
  famille: string | null;
  unite: string;
  /** Quantité proposée en gris = quantité restante au 30/06 de N-1. */
  quantite: number;
  /** Valeur proposée = valeur restante au 30/06 de N-1. */
  valeurEur: number | null;
  /** Valeur ÷ quantité restantes (sert si la quantité reportée est modifiée). */
  pmp: number | null;
  stockAu3006Eur: number | null;
  aVerifier: boolean;
};

/**
 * Report d'une campagne vers la suivante : quantité et valeur restantes, produit par produit.
 * - Campagne close (ou non précisée) : `Stock au 30/06` de la base, pris tel quel ; sinon état final du rejeu.
 * - Campagne en cours : toujours l'état final du rejeu. Le `Stock au 30/06` de la base n'y est pas significatif (0
 *   pour une campagne saisie dans l'app, valeur provisoire pour un import partiel).
 * Un produit sans stock n'est pas reporté (CLAUDE.md §7). Campagne en cours : un stock « à vérifier » reste proposé,
 * même à 0, pour ne pas disparaître sans être vu.
 */
export function propositionsReport(entree: {
  stocks: readonly StockProduitCalc[];
  achats: readonly AchatStockCalc[];
  usages: readonly UsageStockCalc[];
  campagne?: CampagneStockCalc;
}): PropositionReport[] {
  const close = !entree.campagne || estClose(entree.campagne);
  return etatsDeLaCampagne({ ...entree, campagne: { statut: "Terminée" } })
    .filter((e) => e.produitId)
    .map((e) => {
      const quantite = Math.max(0, close ? (e.stockAu3006Qte.valeur ?? 0) : e.rejeu.quantite);
      const valeurEur = close ? e.stockAu3006Eur.valeur : quantite > 0 ? e.rejeu.valeurEur : 0;
      return {
        produitId: e.produitId as string,
        stockProduitId: e.stockProduitId,
        nom: e.nom,
        famille: e.famille,
        unite: e.unite,
        quantite,
        valeurEur,
        pmp: quantite > 0 ? (valeurEur === null ? null : valeurEur / quantite) : e.rejeu.pmp,
        stockAu3006Eur: valeurEur,
        aVerifier: e.aVerifier || (close && e.stockAu3006Eur.aVerifier),
      };
    })
    .filter((p) => p.quantite > 0 || (!close && p.aVerifier));
}

/** Valeur reportée pour une quantité tapée : la proposition si la quantité n'a pas changé, sinon quantité × PMP. */
export function valeurReport(p: PropositionReport, quantite: number | null): number | null {
  if (quantite === null) return null;
  if (Math.abs(quantite - p.quantite) < 1e-9) return p.valeurEur;
  return valeurSortie(quantite, p.pmp);
}

export type EcartReport = {
  produitId: string;
  nom: Texte;
  stockAu3006Qte: number;
  stockAu3006Eur: number;
  ouvertureQte: number;
  ouvertureEur: number;
};

/**
 * Contrôle du report (CLAUDE.md §4 et §7) : stock au 30/06 de N-1 = stock d'ouverture de N, produit par produit.
 * Renvoie les produits en écart (quantité ou valeur, au centime / millième) et les totaux.
 */
export function controleReport(
  stocksN1: readonly StockProduitCalc[],
  stocksN: readonly StockProduitCalc[],
): { stockAu3006Eur: number; ouvertureEur: number; nbProduits: number; ecarts: EcartReport[] } {
  type Acc = EcartReport;
  const parProduit = new Map<string, Acc>();
  const acc = (s: StockProduitCalc): Acc | null => {
    if (!s.produit) return null;
    let a = parProduit.get(s.produit);
    if (!a) {
      a = {
        produitId: s.produit,
        nom: s.nomProduit ? texte(s.nomProduit) : texteAVerif,
        stockAu3006Qte: 0,
        stockAu3006Eur: 0,
        ouvertureQte: 0,
        ouvertureEur: 0,
      };
      parProduit.set(s.produit, a);
    }
    return a;
  };
  for (const s of stocksN1) {
    const a = acc(s);
    if (!a) continue;
    a.stockAu3006Qte += s.stockAu3006Qte ?? 0;
    a.stockAu3006Eur += s.stockAu3006Eur ?? 0;
  }
  for (const s of stocksN) {
    const a = acc(s);
    if (!a) continue;
    a.ouvertureQte += s.ouvertureQte ?? 0;
    a.ouvertureEur += s.ouvertureEur ?? 0;
  }
  const tous = [...parProduit.values()];
  const ecarts = tous.filter(
    (a) =>
      Math.round(a.stockAu3006Eur * 100) !== Math.round(a.ouvertureEur * 100) ||
      Math.round(a.stockAu3006Qte * 1000) !== Math.round(a.ouvertureQte * 1000),
  );
  return {
    stockAu3006Eur: auCentime(tous.reduce((x, a) => x + a.stockAu3006Eur, 0)),
    ouvertureEur: auCentime(tous.reduce((x, a) => x + a.ouvertureEur, 0)),
    nbProduits: tous.filter((a) => a.stockAu3006Qte > 0 || a.stockAu3006Eur > 0).length,
    ecarts,
  };
}
