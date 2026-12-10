import "server-only";
/**
 * Données de l'écran Achats pour une campagne : lit Airtable (par ID) et prépare les entrées de
 * `construireAchats` (src/lib/calculs/achats.ts) et `stockDeLaFamille` (src/lib/calculs/stock.ts).
 * Rien ne plante si un lien manque :
 * - lignes d'achat = celles liées à la campagne (`Campagnes.Achats`), lignes « Report stock » comprises ;
 * - Stock produit = ceux liés à la campagne ; nom du produit = `Produits.Nom` du produit lié ;
 * - pour le stock seulement : les lignes d'achat liées à ces Stock produit (même si leur lien Campagne manque) et
 *   les usages (sorties) liés à ces Stock produit.
 */
import { lireParIds } from "@/lib/airtable/acces";
import type { Campagne } from "@/lib/airtable/schemas";
import { achats as defAchats } from "@/lib/airtable/schemas/achats";
import { produits as defProduits } from "@/lib/airtable/schemas/produits";
import { stockProduit as defStock } from "@/lib/airtable/schemas/stock-produit";
import { usages as defUsages } from "@/lib/airtable/schemas/usages";
import { construireAchats, FAMILLES_INTRANTS, type EcranAchats } from "@/lib/calculs/achats";
import { stockDeLaFamille, type StockProduitCalc, type TableauStock } from "@/lib/calculs/stock";

export type DonneesAchats = {
  ecran: EcranAchats;
  /** Tableau « Stock : <famille> » de chaque famille d'intrants (clé = nom de la famille). */
  stocks: Record<string, TableauStock>;
};

export async function chargerAchats(campagne: Campagne | undefined): Promise<DonneesAchats> {
  const [lignes, stocks] = await Promise.all([
    campagne ? lireParIds(defAchats, campagne.achats) : [],
    campagne ? lireParIds(defStock, campagne.stockProduit) : [],
  ]);

  const dejaLues = new Set(lignes.map((a) => a.id));
  const [autresLignes, usages, produits] = await Promise.all([
    lireParIds(defAchats, stocks.flatMap((s) => s.achats).filter((id) => !dejaLues.has(id))),
    lireParIds(defUsages, stocks.flatMap((s) => s.usages)),
    lireParIds(defProduits, stocks.flatMap((s) => (s.produit ? [s.produit] : []))),
  ]);

  const nomDuProduit = new Map(produits.map((p) => [p.id, p.nom]));
  const entreeStocks: StockProduitCalc[] = stocks.map((s) => ({
    ...s,
    nomProduit: s.produit ? nomDuProduit.get(s.produit) : undefined,
  }));
  const pourStock = {
    stocks: entreeStocks,
    achats: [...lignes, ...autresLignes],
    usages,
    campagne: campagne ? { nom: campagne.nom, statut: campagne.statut } : undefined,
  };

  return {
    ecran: construireAchats({ achats: lignes }),
    stocks: Object.fromEntries(FAMILLES_INTRANTS.map((f) => [f, stockDeLaFamille({ ...pourStock, famille: f })])),
  };
}
