import "server-only";
/**
 * Formulaire Nouvel / Modifier usage (sortie de stock) : lectures pour l'afficher et écritures dans Airtable.
 * Contrôles et plans : src/lib/formulaires/usage.ts (pur).
 *
 * Une sortie = les usages (un par culture) de même `N° sortie`, liés au Stock produit. Écriture en plusieurs requêtes
 * (créer, modifier, supprimer, puis revaloriser les sorties suivantes) : chaque étape relit la base et ne fait que ce
 * qui manque ; relancer avec le même N° termine le travail sans doublon.
 */
import { lire, lireParIds } from "@/lib/airtable/acces";
import {
  creerPlusieursBrut,
  modifierPlusieursBrut,
  supprimerPlusieursBrut,
  type ChampsEcrits,
} from "@/lib/airtable/client";
import { TABLES } from "@/lib/airtable/fields";
import type { Lu } from "@/lib/airtable/lecture";
import type { Campagne } from "@/lib/airtable/schemas";
import { achats as defAchats } from "@/lib/airtable/schemas/achats";
import { produits as defProduits } from "@/lib/airtable/schemas/produits";
import { stockProduit as defStock } from "@/lib/airtable/schemas/stock-produit";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import { usages as defUsages } from "@/lib/airtable/schemas/usages";
import type { CultureAchat } from "@/lib/calculs/achats";
import type { AchatStockCalc, StockProduitCalc, UsageStockCalc } from "@/lib/calculs/stock";
import { culturesUsage, prochainNumeroSortie } from "@/lib/calculs/usages";
import { estRecId } from "@/lib/formulaires/achat";
import { planSortie, type DonneesStock, type PartEcrite, type SortieEcrite } from "@/lib/formulaires/usage";
import { revaloriserStocks } from "./revalorisation";

const FU = TABLES.usages.fields;

export type UsageLu = Lu<typeof defUsages.schema.shape>;

const uniques = (ids: readonly (string | undefined)[]) => [...new Set(ids.filter((x): x is string => !!x))];

// Données envoyées au navigateur : seulement ce que les calculs utilisent.
const stockCalc = (s: Lu<typeof defStock.schema.shape>, nomProduit?: string): StockProduitCalc => ({
  id: s.id,
  cle: s.cle,
  produit: s.produit,
  nomProduit,
  campagne: s.campagne,
  famille: s.famille,
  unite: s.unite,
  ouvertureQte: s.ouvertureQte,
  ouvertureEur: s.ouvertureEur,
  stockAu3006Qte: s.stockAu3006Qte,
  stockAu3006Eur: s.stockAu3006Eur,
  achats: s.achats,
  usages: s.usages,
  aVerifier: s.aVerifier,
});
const achatCalc = (a: Lu<typeof defAchats.schema.shape>): AchatStockCalc => ({
  id: a.id,
  date: a.date,
  type: a.type,
  destination: a.destination,
  stockProduit: a.stockProduit,
  quantite: a.quantite,
  montantTotal: a.montantTotal,
  montantProduitEur: a.montantProduitEur,
  taxesEur: a.taxesEur,
  aVerifier: a.aVerifier,
});
const usageCalc = (u: UsageLu): UsageStockCalc => ({
  id: u.id,
  date: u.date,
  stockProduit: u.stockProduit,
  numeroSortie: u.numeroSortie,
  quantite: u.quantite,
  montantEur: u.montantEur,
  aVerifier: u.aVerifier,
});

export type ContexteFormulaireUsage = DonneesStock & { cultures: CultureAchat[] };

/** Cultures de la campagne et ses Stock produit, avec leurs achats et leurs sorties. */
export async function chargerContexteUsage(campagne: Campagne): Promise<ContexteFormulaireUsage> {
  const [synthese, stocks] = await Promise.all([
    lireParIds(defSynthese, campagne.synthese),
    lireParIds(defStock, campagne.stockProduit),
  ]);
  const [produits, achats, usages] = await Promise.all([
    lireParIds(defProduits, uniques(stocks.map((s) => s.produit))),
    lireParIds(defAchats, uniques(stocks.flatMap((s) => s.achats))),
    lireParIds(defUsages, uniques(stocks.flatMap((s) => s.usages))),
  ]);
  const nom = new Map(produits.map((p) => [p.id, p.nom]));
  return {
    cultures: culturesUsage(synthese),
    stocks: stocks.map((s) => stockCalc(s, s.produit ? nom.get(s.produit) : undefined)),
    achats: achats.map(achatCalc),
    usages: usages.map(usageCalc),
  };
}

/** Usages d'une sortie : par N° sortie, ou l'usage lui-même pour une sortie sans N° (« rec… »). */
export async function lireSortie(numero: string): Promise<UsageLu[]> {
  if (estRecId(numero)) return (await lireParIds(defUsages, [numero])).filter((u) => u.stockProduit);
  return lire(defUsages, `{${FU.numeroSortie.id}}=${JSON.stringify(numero)}`);
}

/** N° de la prochaine sortie de l'année de récolte : `S-2026-0001`… */
export async function numeroNouvelleSortie(anneeRecolte: number): Promise<string> {
  const prefixe = `S-${anneeRecolte}-`;
  const usages = await lire(defUsages, `LEFT({${FU.numeroSortie.id}}, ${prefixe.length})=${JSON.stringify(prefixe)}`);
  return prochainNumeroSortie(anneeRecolte, usages);
}

/**
 * Écrit la sortie `numero` telle que voulue (création ou modification), puis revalorise les sorties suivantes du
 * produit (et de l'ancien produit s'il a changé). Renvoie le nombre d'autres sorties revalorisées.
 */
export async function enregistrerSortie(numero: string, voulu: SortieEcrite): Promise<number> {
  const existants = await lireSortie(numero);
  const plan = planSortie(
    existants.map((u) => ({
      id: u.id,
      syntheseId: u.synthese,
      quantite: u.quantite,
      montantEur: u.montantEur,
      date: u.date,
      mode: u.mode,
      stockProduitId: u.stockProduit,
      famille: u.famille,
    })),
    voulu,
  );
  // Une sortie sans N° (base modifiée à la main) en reçoit un seulement si elle est réécrite.
  const n = estRecId(numero) ? null : numero;
  const champs = (p: PartEcrite): ChampsEcrits => ({
    [FU.synthese.id]: [p.syntheseId],
    [FU.sorte.id]: "Intrants",
    [FU.famille.id]: voulu.famille,
    [FU.stockProduit.id]: [voulu.stockProduitId],
    [FU.numeroSortie.id]: n ?? existants[0]?.numeroSortie ?? null,
    [FU.date.id]: voulu.date,
    [FU.quantite.id]: p.quantite,
    [FU.montantEur.id]: p.montantEur,
    [FU.mode.id]: p.mode,
  });
  await creerPlusieursBrut("usages", plan.creer.map(champs));
  await modifierPlusieursBrut("usages", plan.modifier.map((m) => ({ id: m.id, champs: champs(m.part) })));
  await supprimerPlusieursBrut("usages", plan.supprimer);
  const autres = await revaloriserStocks([voulu.stockProduitId, ...existants.map((u) => u.stockProduit)]);
  return autres;
}

/** Supprime la sortie (le produit retourne en stock) et revalorise les sorties suivantes ; rejouable. */
export async function supprimerSortie(numero: string): Promise<number> {
  const existants = await lireSortie(numero);
  await supprimerPlusieursBrut("usages", existants.map((u) => u.id));
  return revaloriserStocks(existants.map((u) => u.stockProduit));
}
