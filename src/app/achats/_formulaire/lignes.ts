/**
 * Valeurs de départ des lignes du formulaire Achat (pur : utilisé par les pages et par le formulaire).
 */
import {
  culturesCocheesParDefaut,
  FAMILLES_FORMULAIRE,
  TYPES_FORMULAIRE,
  type AchatExistant,
  type CultureAchat,
  type TypeFormulaire,
} from "@/lib/calculs/achats";
import type { EnteteInitiale, LigneInitiale } from "./FormulaireAchat";

/** Nombre enregistré prêt à être modifié (« 1234,5 »), sans arrondi. */
const versSaisie = (v: number | undefined | null) => (v === undefined || v === null ? "" : String(v).replace(".", ","));

/** Ligne vide (maquette : intrant mis en stock, répartition en %). */
export function ligneVide(cultures: readonly CultureAchat[], type: TypeFormulaire = "Intrants", famille?: string): LigneInitiale {
  return {
    type,
    famille: famille && FAMILLES_FORMULAIRE[type].includes(famille) ? famille : FAMILLES_FORMULAIRE[type][0],
    destination: "Mis en stock",
    cochees: culturesCocheesParDefaut(type, cultures),
    mode: "pct",
    saisies: {},
  };
}

/** En-tête et lignes de « Modifier l'achat ». */
export function factureVersSaisie(
  f: AchatExistant,
  produitDeLigne: Readonly<Record<string, string>>,
): { entete: EnteteInitiale; lignes: LigneInitiale[] } {
  return {
    entete: {
      date: f.date.aVerifier ? "" : (f.date.valeur ?? ""),
      fournisseur: f.fournisseur,
      numeroFacture: f.numeroFacture,
      totalFacture: versSaisie(f.totalFactureEur),
    },
    lignes: f.lignes.map((l) => ({
      achatId: l.achatId,
      type: (TYPES_FORMULAIRE as readonly string[]).includes(l.type ?? "") ? (l.type as TypeFormulaire) : "",
      famille: l.famille ?? "",
      produitId: produitDeLigne[l.achatId],
      libelle: l.libelle,
      quantite: versSaisie(l.quantite),
      montant: versSaisie(l.montantProduitEur),
      taxes: versSaisie(l.taxesEur),
      destination: l.destination ?? "Mis en stock",
      cochees: l.cochees,
      mode: "eur",
      saisies: Object.fromEntries(Object.entries(l.saisies).map(([k, v]) => [k, versSaisie(v)])),
    })),
  };
}
