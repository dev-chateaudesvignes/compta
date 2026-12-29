/**
 * Mise en forme de l'écran Ventes (textes déjà prêts pour les composants, données sérialisables).
 * Pur : ni React ni Airtable.
 */
import type { Affichage } from "@/lib/calculs/format";
import { ratio, somme } from "@/lib/calculs/cellule";
import { afficherNombre } from "@/lib/calculs/livraisons";
import { afficherDate, DECIMALES, NUMERO_AIDE_PAC, type LigneVente, type OngletVentes } from "@/lib/calculs/ventes";

/** Cellule du tableau : `vide` = « — » grisé ; `barre` = part de la récolte vendue (largeur 0 à 100). */
export type CelluleVente = { texte: string; aVerifier: boolean; vide: boolean; barre: number | null };

export type LigneVueVente = {
  id: string;
  /** Libellé accessible du bouton ⋯. */
  libelleActions: string;
  /** Date, Type, Quantité nette, Montant brut, Taxes, Cotisations, Montant net, Cumul vente, Part de la récolte. */
  cellules: CelluleVente[];
  /** « Modifier » ou « Modifier l'aide PAC ». */
  libelleModifier: string;
  /** Formulaire de la vente ou de l'aide PAC ; null si l'aide n'a pas de n° lisible (« à vérifier »). */
  hrefModifier: string | null;
  supprimable: boolean;
  /** Question de la confirmation de suppression. */
  questionSuppression: string;
};

export const COLONNES = [
  { libelle: "Date", classe: "" },
  { libelle: "Type", classe: "obs" },
  { libelle: "Quantité nette (t)", classe: "" },
  { libelle: "Montant brut (€)", classe: "" },
  { libelle: "Taxes (€)", classe: "" },
  { libelle: "Cotisations (€)", classe: "" },
  { libelle: "Montant net (€)", classe: "b" },
  { libelle: "Cumul vente (t)", classe: "" },
  { libelle: "Part de la récolte vendue", classe: "" },
] as const;

/** Clé d'URL de l'onglet « ventes sans culture » (lien Synthèse vide ou faux). */
export const SLUG_SANS_CULTURE = "a-verifier";

const cel = (a: Affichage, barre: number | null = null): CelluleVente => ({
  texte: a.texte,
  aVerifier: a.etat === "a-verifier",
  vide: a.etat === "vide",
  barre,
});

export function ligneVue(l: LigneVente): LigneVueVente {
  const date = afficherDate(l.dateFr);
  const type = l.type.aVerifier ? "à vérifier" : (l.type.valeur ?? "—");
  const part = afficherNombre(l.partVenduePct, DECIMALES.partPct, "%");
  const net = afficherNombre(l.montantNetEur, DECIMALES.montantEur, "€");
  // Comme le message de suppression de la maquette : « la vente du 10/10/2025 (Vente de grain, 4 025,00 € net) ».
  const quand = date.etat === "normal" ? `du ${date.texte}` : date.texte;
  return {
    id: l.id,
    libelleActions: `Actions pour la vente ${quand} (${type}, ${net.texte}${net.etat === "normal" ? " net" : ""})`,
    cellules: [
      // Date vide : « sans date » sans grisé (la maquette n'a pas grisé le « — » de la date).
      { ...cel(date), vide: false },
      { texte: l.complement ? `${type} (${l.complement})` : type, aVerifier: l.type.aVerifier, vide: false, barre: null },
      cel(afficherNombre(l.quantiteT, DECIMALES.quantiteT)),
      cel(afficherNombre(l.montantBrutEur, DECIMALES.montantEur)),
      cel(afficherNombre(l.taxesEur, DECIMALES.montantEur)),
      cel(afficherNombre(l.cotisationsEur, DECIMALES.montantEur)),
      cel(afficherNombre(l.montantNetEur, DECIMALES.montantEur)),
      cel(afficherNombre(l.cumulT, DECIMALES.cumulT)),
      cel(part, part.etat === "normal" ? l.largeurBarrePct : null),
    ],
    libelleModifier: l.action.modifier === "aide-pac" ? "Modifier l'aide PAC" : "Modifier",
    hrefModifier:
      l.action.modifier === "vente"
        ? `/ventes/${l.id}/modifier`
        : l.numeroAidePac.valeur && NUMERO_AIDE_PAC.test(l.numeroAidePac.valeur)
          ? `/ventes/aide-pac/${l.numeroAidePac.valeur}/modifier`
          : null,
    supprimable: l.action.supprimable,
    questionSuppression: `Supprimer la vente ${quand} (${type}, ${net.texte}${net.etat === "normal" ? " net" : ""}) ?`,
  };
}

/** Onglet des ventes sans culture : mêmes totaux qu'un onglet culture, sans récolte. */
export function ongletSansCulture(lignes: LigneVente[]): OngletVentes {
  const grain = lignes.filter((l) => l.estGrain);
  const quantiteT = somme(grain.map((l) => l.quantiteT));
  const netEur = somme(grain.map((l) => l.montantNetEur));
  const vide = { valeur: null, aVerifier: false };
  return {
    syntheseId: SLUG_SANS_CULTURE,
    cultureId: null,
    nom: { valeur: null, aVerifier: true },
    couleur: "#A3231B",
    recolteT: vide,
    nbVentes: lignes.length,
    totalNetEur: somme(lignes.map((l) => l.montantNetEur)),
    grain: { quantiteT, netEur, prixMoyenEurT: ratio(netEur, quantiteT) },
    partVenduePct: vide,
    lignes,
  };
}
