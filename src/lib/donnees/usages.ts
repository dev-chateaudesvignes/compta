import "server-only";
/**
 * Données de l'écran Usages pour une campagne : lit Airtable (par ID) et prépare les entrées de
 * `construireUsages` (src/lib/calculs/usages.ts). Rien ne plante si un lien manque :
 * - lignes Synthèse = celles liées à la campagne ;
 * - usages = ceux liés à ces lignes Synthèse (un usage sans lien Synthèse n'a pas de campagne : invisible ici) ;
 * - lignes d'achat = celles que désignent ces usages (libellé, date, type : Report stock sans menu) ;
 * - Stock produit = ceux que désignent ces usages (sorties de stock), avec le nom du produit lié.
 */
import { lireParIds } from "@/lib/airtable/acces";
import { idsPresents } from "@/lib/airtable/id";
import type { Campagne } from "@/lib/airtable/schemas";
import { achats as defAchats } from "@/lib/airtable/schemas/achats";
import { produits as defProduits } from "@/lib/airtable/schemas/produits";
import { stockProduit as defStock } from "@/lib/airtable/schemas/stock-produit";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import { usages as defUsages } from "@/lib/airtable/schemas/usages";
import { construireUsages, type EcranUsages } from "@/lib/calculs/usages";

export async function chargerUsages(campagne: Campagne | undefined): Promise<EcranUsages> {
  const lignesSynthese = campagne ? await lireParIds(defSynthese, campagne.synthese) : [];
  const usages = await lireParIds(defUsages, lignesSynthese.flatMap((s) => s.usages));

  const [achats, stocks] = await Promise.all([
    lireParIds(defAchats, idsPresents(usages.map((u) => u.achat))),
    lireParIds(defStock, idsPresents(usages.map((u) => u.stockProduit))),
  ]);
  const produits = await lireParIds(defProduits, idsPresents(stocks.map((s) => s.produit)));
  const nomDuProduit = new Map(produits.map((p) => [p.id, p.nom]));

  return construireUsages({
    usages,
    synthese: lignesSynthese,
    nomCampagne: campagne?.nom,
    achats,
    stocks: stocks.map((s) => ({ ...s, nomProduit: s.produit ? nomDuProduit.get(s.produit) : undefined })),
  });
}
