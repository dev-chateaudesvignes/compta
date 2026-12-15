/**
 * Compte d'exploitation prévisionnel : même tableau que le compte réel, à partir des valeurs saisies et, à défaut, des
 * valeurs grises. TypeScript pur.
 *
 * Règles (decisions.md, 27/11, 28/11 et 15/12/2026) :
 * - valeur grise = celle de la campagne, sinon celle de la campagne précédente (même culture) ;
 * - surface = celle de l'assolement ; tonnage = surface × rendement ; ventes de grain = tonnage × prix ;
 * - Bonus TSA : colonne Total seulement ; totaux, marge, résultat et « par ha » toujours calculés.
 */
import { aDesDonnees, construireCompte, type CleMontant, type ColonneSource, type CompteExploitation } from "./synthese";

/** Poste (option de `Budget valeurs.Poste`) → champ de la Synthèse. */
const CHIFFRE_AFFAIRES = { "Paille / foin": "pailleFoinEur", "Aides PAC": "aidesPacEur", "Indemnité grêle": "indemniteGreleEur" } as const;
const INTRANTS = {
  Engrais: "engrais",
  "Composts / fientes": "compostsFientes",
  Semences: "semences",
  Désherbants: "desherbants",
  Fongicides: "fongicides",
  Insecticides: "insecticides",
  Antilimaces: "antilimaces",
  "Autres phytos": "autresPhytos",
  Adjuvants: "adjuvants",
  Régulateurs: "regulateurs",
  Glyphosate: "glyphosate",
  Oligos: "oligos",
  "CaO-MgO / analyse terre": "caoMgoAnalyseTerre",
  "Divers à répartir": "diversARepartir",
  Divers: "diversIntrants",
  "Assurance grêle": "assuranceGrele",
} as const;
const PRESTATIONS = {
  "Travail du sol": "travailDuSol",
  "Autres travaux": "autresTravaux",
  "Travaux divers à répartir": "travauxDiversARepartir",
  "Clause gasoil": "clauseGasoil",
  Récolte: "recolte",
} as const;
const FRAIS_GENERAUX = {
  MSA: "msa",
  "Fermages / baux": "fermagesBaux",
  Assurances: "assurances",
  "Téléphone / internet": "telephoneInternet",
  "Centre comptable": "centreComptable",
  "Taxes / AFR": "taxesAfr",
  Impôts: "impots",
  "Divers frais généraux": "diversFraisGeneraux",
} as const;
export const POSTE_RENDEMENT = "Rendement (t/ha)";
export const POSTE_PRIX = "Prix unitaire (€/t)";
export const POSTE_TSA = "Bonus TSA";
const PAR_CULTURE = {
  [POSTE_RENDEMENT]: "rendementTHa",
  [POSTE_PRIX]: "prixUnitaireEurT",
  ...CHIFFRE_AFFAIRES,
  ...INTRANTS,
  ...PRESTATIONS,
  ...FRAIS_GENERAUX,
} as const satisfies Record<string, CleMontant>;

export type Poste = keyof typeof PAR_CULTURE | typeof POSTE_TSA;
export const POSTES = [...Object.keys(PAR_CULTURE), POSTE_TSA] as Poste[];
const POSTE_DE = new Map<string, Poste>([...Object.entries(PAR_CULTURE).map(([p, c]) => [c, p as Poste] as const), ["bonusTsa", POSTE_TSA]]);
/** Poste saisi sur une ligne du tableau ; undefined = ligne calculée. */
export const posteDeLigne = (cle: string | undefined) => (cle === undefined ? undefined : POSTE_DE.get(cle));

/** Case du tableau : « <ligne Synthèse>|<poste> » ; Bonus TSA : « total|Bonus TSA ». */
export const cleCase = (syntheseId: string, poste: Poste) => `${syntheseId}|${poste}`;
export const CASE_TSA = `total|${POSTE_TSA}`;

// ---------- Valeurs grises ----------

type Source = ColonneSource & { culture?: string; quantiteVendueT?: number };
type CampagneTsa = { bonusTsaNonReparti?: number };

export type ColonneBudget = Pick<ColonneSource, "id" | "nomCulture" | "couleur" | "ordre" | "surfacePacHa" | "aVerifier">;
export type BaseBudget = {
  colonnes: ColonneBudget[];
  /** Valeur grise de chaque case (absente = 0). */
  grises: Record<string, number>;
};

/**
 * Valeur d'une culture ; undefined si elle n'a rien. Prix = ventes ÷ quantité VENDUE : une récolte vendue à moitié ne
 * donne pas un prix divisé par deux.
 */
function valeurDe(c: Source | undefined, cle: CleMontant): number | undefined {
  if (!c || c.aVerifier.some((a) => a.cle === cle)) return undefined;
  const v = cle === "prixUnitaireEurT" && c.quantiteVendueT && c.ventesNettesDeGrainEur ? c.ventesNettesDeGrainEur / c.quantiteVendueT : c[cle];
  return v || undefined;
}

export function baseBudget(o: {
  campagne: CampagneTsa;
  cultures: readonly Source[];
  precedente?: CampagneTsa;
  culturesPrecedentes: readonly Source[];
}): BaseBudget {
  const grises: Record<string, number> = {};
  const cultures = o.cultures.filter(aDesDonnees);
  for (const c of cultures) {
    const avant = o.culturesPrecedentes.find((p) => (c.culture ? p.culture === c.culture : !!c.nomCulture && p.nomCulture === c.nomCulture));
    for (const [poste, cle] of Object.entries(PAR_CULTURE)) {
      const v = valeurDe(c, cle) ?? valeurDe(avant, cle);
      if (v !== undefined) grises[cleCase(c.id, poste as Poste)] = v;
    }
  }
  const tsa = o.campagne.bonusTsaNonReparti || o.precedente?.bonusTsaNonReparti;
  if (tsa) grises[CASE_TSA] = tsa;
  return {
    colonnes: cultures.map((c) => ({
      id: c.id,
      nomCulture: c.nomCulture,
      couleur: c.couleur,
      ordre: c.ordre,
      surfacePacHa: c.surfacePacHa,
      aVerifier: c.aVerifier.filter((a) => a.cle === "surfacePacHa"),
    })),
    grises,
  };
}

// ---------- Tableau ----------

/** Dépend de la surface : « à vérifier » si elle l'est. */
const SELON_SURFACE: CleMontant[] = [
  "tonnageLivreT", "ventesNettesDeGrainEur", "totalChiffreDaffairesEur", "intrantsParHa", "margeBrute", "margeBruteParHa", "resultatAvantImpots", "resultatParHa",
];

/** `saisies` : valeurs tapées, par case ; elles remplacent les grises (0 compris). */
export function construireBudget(base: BaseBudget, saisies: Readonly<Record<string, number>>): CompteExploitation {
  const valeur = (cle: string) => saisies[cle] ?? base.grises[cle] ?? 0;
  const colonnes = base.colonnes.map((c): ColonneSource => {
    const v = Object.fromEntries(Object.entries(PAR_CULTURE).map(([poste, cle]) => [cle, valeur(cleCase(c.id, poste as Poste))])) as Record<
      (typeof PAR_CULTURE)[keyof typeof PAR_CULTURE],
      number
    >;
    const total = (postes: Record<string, keyof typeof v>) => Object.values(postes).reduce((a, cle) => a + v[cle], 0);
    const surface = c.surfacePacHa ?? 0;
    const parHa = (x: number) => (surface ? x / surface : undefined);
    const tonnage = surface * v.rendementTHa;
    const ventes = tonnage * v.prixUnitaireEurT;
    const ca = ventes + total(CHIFFRE_AFFAIRES);
    const intrants = total(INTRANTS);
    const prestations = total(PRESTATIONS);
    const frais = total(FRAIS_GENERAUX);
    const marge = ca - intrants;
    const resultat = marge - prestations - frais;
    return {
      ...c,
      ...v,
      aVerifier: c.aVerifier.length ? [...c.aVerifier, ...SELON_SURFACE.map((cle) => ({ cle }))] : [],
      tonnageLivreT: tonnage,
      ventesNettesDeGrainEur: ventes,
      totalChiffreDaffairesEur: ca,
      totalIntrants: intrants,
      intrantsParHa: parHa(intrants),
      margeBrute: marge,
      margeBruteParHa: parHa(marge),
      totalPrestations: prestations,
      totalFraisGeneraux: frais,
      resultatAvantImpots: resultat,
      resultatParHa: parHa(resultat),
    };
  });
  return construireCompte(colonnes, { bonusTsaNonReparti: valeur(CASE_TSA), aVerifier: [] });
}

/** « Budget du 15/12/2026 », puis « Budget du 15/12/2026 (2) » le même jour. */
export function nomNouveauBudget(iso: string, existants: readonly string[]): string {
  const nom = `Budget du ${iso.split("-").reverse().join("/")}`;
  if (!existants.includes(nom)) return nom;
  let n = 2;
  while (existants.includes(`${nom} (${n})`)) n++;
  return `${nom} (${n})`;
}
