/**
 * Historique (Synthèse) : les grands chiffres du compte d'exploitation, campagne par campagne, au total et par culture.
 * Mêmes calculs que l'écran Synthèse (`construireCompte`), Bonus TSA compris dans le total. TypeScript pur.
 */
import { vide, type Cellule } from "./cellule";
import { construireCompte, type CampagneSource, type CleMontant, type ColonneSource } from "./synthese";

export const INDICATEURS = [
  { cle: "totalChiffreDaffairesEur", libelle: "Chiffre d'affaires" },
  { cle: "totalIntrants", libelle: "Intrants" },
  { cle: "margeBrute", libelle: "Marge brute" },
  { cle: "totalPrestations", libelle: "Prestations" },
  { cle: "totalFraisGeneraux", libelle: "Frais généraux" },
  { cle: "resultatAvantImpots", libelle: "Résultat avant impôts" },
] as const satisfies readonly { cle: CleMontant; libelle: string }[];
export type CleIndicateur = (typeof INDICATEURS)[number]["cle"];

export type CampagneHistorique = CampagneSource & {
  nom: string;
  /** Lignes Synthèse de la campagne ; `culture` = ID de la culture. */
  lignes: readonly (ColonneSource & { culture?: string })[];
};

/** Une valeur par campagne (même ordre que `campagnes`) ; culture absente cette année-là = vide. */
export type SerieHistorique = { id: string; nom: string; couleur?: string; valeurs: Record<CleIndicateur, Cellule[]> };
export type Historique = { campagnes: string[]; series: SerieHistorique[] };

export const TOTAL = "total";

/** `campagnes` : de la plus ancienne à la plus récente. Première série = Total, puis les cultures par `Ordre`. */
export function construireHistorique(campagnes: readonly CampagneHistorique[]): Historique {
  const nouvelle = (id: string, nom: string, couleur?: string): SerieHistorique => ({
    id,
    nom,
    couleur,
    valeurs: Object.fromEntries(INDICATEURS.map((i) => [i.cle, campagnes.map(() => vide)])) as SerieHistorique["valeurs"],
  });
  const total = nouvelle(TOTAL, "Total");
  const cultures = new Map<string, { ordre: number; serie: SerieHistorique }>();

  campagnes.forEach((campagne, n) => {
    const compte = construireCompte([...campagne.lignes], campagne);
    const lignes = compte.blocs.flatMap((b) => b.lignes);
    for (const { cle } of INDICATEURS) {
      const ligne = lignes.find((l) => l.cle === cle)!;
      total.valeurs[cle][n] = ligne.total;
      compte.cultures.forEach((colonne, i) => {
        const source = campagne.lignes.find((l) => l.id === colonne.id);
        if (!source?.culture) return; // sans culture (base modifiée à la main) : comptée dans le total seulement
        let c = cultures.get(source.culture);
        if (!c) cultures.set(source.culture, (c = { ordre: source.ordre ?? 999, serie: nouvelle(source.culture, colonne.nom, colonne.couleur) }));
        c.serie.valeurs[cle][n] = ligne.cultures[i];
      });
    }
  });

  return {
    campagnes: campagnes.map((c) => c.nom),
    series: [total, ...[...cultures.values()].sort((a, b) => a.ordre - b.ordre || a.serie.nom.localeCompare(b.serie.nom, "fr")).map((c) => c.serie)],
  };
}

/** Graduations rondes (1, 2 ou 5 × 10ⁿ) qui couvrent les valeurs, 0 compris ; 3 à 6 traits. */
export function graduations(valeurs: readonly number[]): number[] {
  const [min, max] = [Math.min(0, ...valeurs), Math.max(0, ...valeurs)];
  if (min === max) return [0];
  const brut = (max - min) / 4;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 5, 10].map((m) => m * p).find((x) => x >= brut)!;
  const [bas, haut] = [Math.floor(min / pas), Math.ceil(max / pas)];
  return Array.from({ length: haut - bas + 1 }, (_, i) => (bas + i) * pas);
}
