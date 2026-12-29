/**
 * Compte d'exploitation (écran Synthèse) : construction du tableau à partir des lignes Synthèse
 * (une par culture) et des chiffres de la campagne. TypeScript pur : ni React ni Airtable.
 *
 * Règles (decisions.md « Page Synthèse = compte d'exploitation », 27/11 et 02/12) :
 * - colonnes = Total puis les cultures (triées par Ordre) ;
 * - colonne Total : somme des cultures ; « par ha » = total ÷ surface totale ; « % du CA » = total ÷ CA total ;
 *   rendement et prix unitaire : pas de total ;
 * - grain non vendu = tonnage livré − quantité vendue (compte réel seulement : un budget ne connaît pas les ventes) ;
 * - Bonus TSA non réparti : colonne Total seulement, ajouté au Total prestations et retiré du Résultat ;
 * - les valeurs par culture viennent d'Airtable (rollups, formules) ; l'app ne fait que le Total et les %.
 */

import { aVerif, COULEUR_INCONNUE, estAVerifier, somme, val, vide, type Cellule } from "./cellule";

export type Format = "eur" | "ha" | "t" | "prix" | "pct";
export type Style = "" | "sous-total" | "par-ha" | "fort" | "fort-ha";

export type Ligne = {
  libelle: string;
  /** Champ montré par la ligne (compte prévisionnel : case à saisir) ; absent pour les « % du CA ». */
  cle?: CleMontant | "bonusTsa";
  format: Format;
  style: Style;
  /** Couleur selon le signe (marge, résultat). */
  signe: boolean;
  total: Cellule;
  cultures: Cellule[];
};

export type Bloc = { titre: string; depliant: boolean; lignes: Ligne[] };

export type CompteExploitation = {
  cultures: { id: string; nom: string; couleur: string }[];
  blocs: Bloc[];
};

// ---------- Entrées ----------

const MONTANTS = [
  "surfacePacHa",
  "tonnageLivreT",
  "quantiteVendueT",
  "rendementTHa",
  "prixUnitaireEurT",
  "ventesNettesDeGrainEur",
  "pailleFoinEur",
  "aidesPacEur",
  "indemniteGreleEur",
  "totalChiffreDaffairesEur",
  "engrais",
  "compostsFientes",
  "semences",
  "desherbants",
  "fongicides",
  "insecticides",
  "antilimaces",
  "autresPhytos",
  "adjuvants",
  "regulateurs",
  "glyphosate",
  "oligos",
  "caoMgoAnalyseTerre",
  "diversARepartir",
  "diversIntrants",
  "assuranceGrele",
  "totalIntrants",
  "intrantsParHa",
  "margeBrute",
  "margeBruteParHa",
  "travailDuSol",
  "autresTravaux",
  "travauxDiversARepartir",
  "clauseGasoil",
  "recolte",
  "totalPrestations",
  "msa",
  "fermagesBaux",
  "assurances",
  "telephoneInternet",
  "centreComptable",
  "taxesAfr",
  "impots",
  "diversFraisGeneraux",
  "totalFraisGeneraux",
  "resultatAvantImpots",
  "resultatParHa",
] as const;

export type CleMontant = (typeof MONTANTS)[number];

/** Une ligne Synthèse (une culture), telle que lue dans Airtable. */
export type ColonneSource = {
  id: string;
  nomCulture?: string;
  couleur?: string;
  ordre?: number;
  /** Clés des champs « à vérifier ». */
  aVerifier: { cle: string }[];
} & { [K in CleMontant]?: number };

export type CampagneSource = {
  /** Bonus TSA hors culture (positif = charge). */
  bonusTsaNonReparti?: number;
  /** Clés des champs « à vérifier » de la campagne. */
  aVerifier: { cle: string }[];
};

// ---------- Construction ----------

function cellule(col: ColonneSource, cle: CleMontant): Cellule {
  if (estAVerifier(col, cle)) return aVerif;
  return val(col[cle] ?? null);
}

/** Contrairement à `ratio` de cellule.ts, un numérateur à 0 donne 0 (pas vide). */
function rapport(num: Cellule, den: Cellule, facteur = 1): Cellule {
  if (num.aVerifier || den.aVerifier) return aVerif;
  if (!den.valeur || num.valeur === null) return vide;
  return val((facteur * num.valeur) / den.valeur);
}

function plus(a: Cellule, b: Cellule, sens: 1 | -1): Cellule {
  if (a.aVerifier || b.aVerifier) return aVerif;
  return val((a.valeur ?? 0) + sens * (b.valeur ?? 0));
}

/** Une culture apparaît si elle a une surface ou au moins un montant (rien ne disparaît du total). */
export function aDesDonnees(col: ColonneSource): boolean {
  return col.aVerifier.length > 0 || MONTANTS.some((k) => (col[k] ?? 0) !== 0);
}

export function construireCompte(colonnes: ColonneSource[], campagne: CampagneSource): CompteExploitation {
  const cols = colonnes
    .filter(aDesDonnees)
    .sort((a, b) => (a.ordre ?? 999) - (b.ordre ?? 999) || (a.nomCulture ?? "").localeCompare(b.nomCulture ?? ""));

  const parCulture = (cle: CleMontant) => cols.map((c) => cellule(c, cle));

  const tsa: Cellule = estAVerifier(campagne, "bonusTsaNonReparti")
    ? aVerif
    : val(campagne.bonusTsaNonReparti ?? 0);

  const nonVendu = cols.map((c) => plus(cellule(c, "tonnageLivreT"), cellule(c, "quantiteVendueT"), -1));
  const ligneNonVendu: Ligne = { libelle: "Grain non vendu (t)", format: "t", style: "", signe: false, total: somme(nonVendu), cultures: nonVendu };
  const ventesConnues = cols.some((c) => c.quantiteVendueT !== undefined || estAVerifier(c, "quantiteVendueT"));

  const surfaceTotale = somme(parCulture("surfacePacHa"));
  const caTotal = somme(parCulture("totalChiffreDaffairesEur"));

  /** Ligne de montants : total = somme des cultures (sauf total imposé). */
  const ligne = (
    libelle: string,
    cle: CleMontant,
    opts: { format?: Format; style?: Style; signe?: boolean; total?: Cellule } = {},
  ): Ligne => {
    const cultures = parCulture(cle);
    return {
      libelle,
      cle,
      format: opts.format ?? "eur",
      style: opts.style ?? "",
      signe: opts.signe ?? false,
      total: opts.total ?? somme(cultures),
      cultures,
    };
  };

  const ligneParHa = (libelle: string, cle: CleMontant, total: Cellule, style: Style, signe = false): Ligne =>
    ligne(libelle, cle, { style, signe, total: rapport(total, surfaceTotale) });

  const lignePct = (base: Ligne): Ligne => ({
    libelle: "% du chiffre d'affaires",
    format: "pct",
    style: "",
    signe: true,
    total: rapport(base.total, caTotal, 100),
    cultures: base.cultures.map((c, i) => rapport(c, cellule(cols[i], "totalChiffreDaffairesEur"), 100)),
  });

  const sansTotal = (l: Ligne): Ligne => ({ ...l, total: vide });

  // Intrants, prestations, frais généraux
  const totalIntrants = ligne("Total intrants", "totalIntrants", { style: "sous-total" });
  const margeBrute = ligne("Marge brute", "margeBrute", { style: "fort", signe: true });
  const totalPrestations = ligne("Total prestations", "totalPrestations", { style: "sous-total" });
  totalPrestations.total = plus(totalPrestations.total, tsa, 1);
  const resultat = ligne("Résultat avant impôts", "resultatAvantImpots", { style: "fort", signe: true });
  resultat.total = plus(resultat.total, tsa, -1);

  const ligneTsa: Ligne = {
    libelle: "Autres travaux Bonus TSA",
    cle: "bonusTsa",
    format: "eur",
    style: "",
    signe: false,
    total: tsa,
    cultures: cols.map(() => vide),
  };

  return {
    cultures: cols.map((c) => ({ id: c.id, nom: c.nomCulture ?? "à vérifier", couleur: c.couleur ?? COULEUR_INCONNUE })),
    blocs: [
      {
        titre: "Informations",
        depliant: false,
        lignes: [
          ligne("Surface PAC (ha)", "surfacePacHa", { format: "ha" }),
          ligne("Tonnage livré (t)", "tonnageLivreT", { format: "t" }),
          ...(ventesConnues ? [ligneNonVendu] : []),
          sansTotal(ligne("Rendement (t/ha)", "rendementTHa", { format: "ha" })),
          sansTotal(ligne("Prix unitaire (€/t)", "prixUnitaireEurT", { format: "prix" })),
        ],
      },
      {
        titre: "Chiffre d'affaires",
        depliant: true,
        lignes: [
          ligne("Ventes nettes de grain", "ventesNettesDeGrainEur"),
          ligne("Paille / foin", "pailleFoinEur"),
          ligne("Aides PAC (DPB + primes)", "aidesPacEur"),
          ligne("Indemnité assurance grêle", "indemniteGreleEur"),
          ligne("Total chiffre d'affaires", "totalChiffreDaffairesEur", { style: "sous-total" }),
        ],
      },
      {
        titre: "Intrants",
        depliant: true,
        lignes: [
          ligne("Engrais", "engrais"),
          ligne("Composts / fientes", "compostsFientes"),
          ligne("Semences", "semences"),
          ligne("Désherbants", "desherbants"),
          ligne("Fongicides", "fongicides"),
          ligne("Insecticides", "insecticides"),
          ligne("Antilimaces", "antilimaces"),
          ligne("Autres phytos", "autresPhytos"),
          ligne("Adjuvants", "adjuvants"),
          ligne("Régulateurs", "regulateurs"),
          ligne("Glyphosate", "glyphosate"),
          ligne("Oligos", "oligos"),
          ligne("CaO-MgO / analyse terre", "caoMgoAnalyseTerre"),
          ligne("Divers à répartir", "diversARepartir"),
          ligne("Divers", "diversIntrants"),
          ligne("Assurance grêle", "assuranceGrele"),
          totalIntrants,
          ligneParHa("Intrants par ha", "intrantsParHa", totalIntrants.total, "par-ha"),
        ],
      },
      {
        titre: "Marge brute",
        depliant: false,
        lignes: [
          margeBrute,
          ligneParHa("Marge brute par ha", "margeBruteParHa", margeBrute.total, "fort-ha", true),
          lignePct(margeBrute),
        ],
      },
      {
        titre: "Prestations",
        depliant: true,
        lignes: [
          ligne("Travail du sol", "travailDuSol"),
          ligne("Autres travaux", "autresTravaux"),
          ligne("Travaux divers à répartir", "travauxDiversARepartir"),
          ligneTsa,
          ligne("Clause gasoil", "clauseGasoil"),
          ligne("Récolte", "recolte"),
          totalPrestations,
        ],
      },
      {
        titre: "Frais généraux",
        depliant: true,
        lignes: [
          ligne("MSA", "msa"),
          ligne("Fermages / baux", "fermagesBaux"),
          ligne("Assurances", "assurances"),
          ligne("Téléphone / internet", "telephoneInternet"),
          ligne("Centre comptable", "centreComptable"),
          ligne("Taxes / AFR", "taxesAfr"),
          ligne("Impôts", "impots"),
          ligne("Divers", "diversFraisGeneraux"),
          ligne("Total frais généraux", "totalFraisGeneraux", { style: "sous-total" }),
        ],
      },
      {
        titre: "Résultat avant impôts",
        depliant: false,
        lignes: [
          resultat,
          ligneParHa("Résultat par ha", "resultatParHa", resultat.total, "fort-ha", true),
          lignePct(resultat),
        ],
      },
    ],
  };
}
