import "server-only";
/**
 * Revalorisation des sorties de stock après une correction passée (decisions.md 14/12 « Achat / stock : correction
 * d'un achat passé ») : le stock du produit est rejoué dans l'ordre (PMP glissant) et chaque sortie dont la valeur
 * change voit ses usages réécrits (chaque culture garde sa quantité, montant au centime, reste sur la dernière).
 *
 * Pas de revalorisation pour une campagne terminée, ni pour un stock « à vérifier » (mouvement sans date, quantité
 * inconnue, sortie au-delà du stock) : on n'écrit rien sur une donnée douteuse. Rejouable : relancer ne change rien
 * de plus.
 */
import { lireParIds } from "@/lib/airtable/acces";
import { modifierPlusieursBrut } from "@/lib/airtable/client";
import { TABLES } from "@/lib/airtable/fields";
import { achats as defAchats } from "@/lib/airtable/schemas/achats";
import { campagnes as defCampagnes } from "@/lib/airtable/schemas/campagnes";
import { stockProduit as defStock } from "@/lib/airtable/schemas/stock-produit";
import { usages as defUsages } from "@/lib/airtable/schemas/usages";
import { estClose, etatStock, recalculerSorties } from "@/lib/calculs/stock";
import { montantsRevalorises } from "@/lib/formulaires/usage";

const FU = TABLES.usages.fields;

/** Revalorise les sorties des Stock produit donnés ; renvoie le nombre de sorties dont la valeur a changé. */
export async function revaloriserStocks(ids: readonly (string | undefined | null)[]): Promise<number> {
  const uniques = [...new Set(ids.filter((x): x is string => !!x))];
  if (!uniques.length) return 0;
  const stocks = await lireParIds(defStock, uniques);
  const campagnes = await lireParIds(defCampagnes, [...new Set(stocks.flatMap((s) => (s.campagne ? [s.campagne] : [])))]);
  let n = 0;
  for (const s of stocks) {
    const campagne = campagnes.find((c) => c.id === s.campagne);
    if (!campagne || estClose(campagne) || !s.usages.length) continue;
    const [achats, usages] = await Promise.all([lireParIds(defAchats, s.achats), lireParIds(defUsages, s.usages)]);
    const etat = etatStock(s, { achats, usages }, campagne);
    if (etat.rejeu.aVerifier) continue;
    const parSortie = new Map<string, typeof usages>();
    for (const u of usages) {
      const cle = u.numeroSortie || u.id;
      parSortie.set(cle, [...(parSortie.get(cle) ?? []), u]);
    }
    const valeursEnBase = Object.fromEntries(
      [...parSortie].map(([cle, us]) => [cle, us.reduce((a, u) => a + (u.montantEur ?? 0), 0)]),
    );
    const modifs = recalculerSorties(etat.rejeu, valeursEnBase).flatMap((x) => {
      const us = [...(parSortie.get(x.id) ?? [])].sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0));
      const m = montantsRevalorises(us, x.valeurRecalculeeEur);
      if (m.length) n++;
      return m.map((u) => ({ id: u.id, champs: { [FU.montantEur.id]: u.montantEur } }));
    });
    await modifierPlusieursBrut("usages", modifs);
  }
  return n;
}
