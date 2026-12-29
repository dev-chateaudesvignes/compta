import { describe, expect, it } from "vitest";
import { baseBudget, CASE_TSA, cleCase, construireBudget } from "./budget";
import { afficherCellule } from "./format";
import { construireCompte, type ColonneSource, type Ligne } from "./synthese";

/**
 * Campagne 2024 / 2025, chiffres du FARM 24-25 (maquette Main.dc.html, vérifiés contre la base).
 * Les champs calculés par Airtable (totaux, marge, résultat, /ha) sont recalculés ici comme les formules.
 */
const NOMS = ["Blé", "Orge d'hiver", "Colza", "Maïs", "Jachère"];
const v = (...x: number[]) => x;
const D = {
  surfacePacHa: v(21.58, 15.67, 14.87, 6.68, 5.18),
  tonnageLivreT: v(153.351, 85.755, 55.889, 45.763, 0),
  ventesNettesDeGrainEur: v(24548.65, 13401.56, 26968.36, 6549.57, 0),
  pailleFoinEur: v(394.91, 286.76, 0, 0, 163.8),
  aidesPacEur: v(4901.49, 3559.14, 3377.44, 1517.23, 1176.54),
  indemniteGreleEur: v(0, 12227.25, 3515.0, 0, 0),
  engrais: v(5893.75, 3440.33, 3824.8, 1713.64, 161.29),
  compostsFientes: v(2306.13, 1674.56, 3661.2, 713.86, 0),
  semences: v(1560.0, 1601.74, 794.0, 1725.63, 0),
  desherbants: v(2388.02, 2433.9, 1395.85, 523.32, 0),
  fongicides: v(826.39, 375.0, 1376.41, 178.5, 0),
  insecticides: v(64.8, 0, 198.75, 667.6, 0),
  antilimaces: v(1217.99, 997.83, 291.3, 93.86, 0),
  autresPhytos: v(192.3, 327.09, 843.18, 0, 0),
  glyphosate: v(219.73, 159.55, 151.41, 68.02, 0),
  oligos: v(0, 0, 230.0, 0, 0),
  caoMgoAnalyseTerre: v(1750.25, 0, 1600.0, 0, 0),
  diversARepartir: v(102.06, 74.11, 70.33, 31.59, 0),
  diversIntrants: v(256.68, 153.65, 205.09, 240.07, 0),
  assuranceGrele: v(305.27, 331.57, 1002.48, 213.6, 0),
  travailDuSol: v(4316.0, 3134.0, 3665.2, 1630.8, 0),
  autresTravaux: v(405.57, 266.15, 81.79, 562.8, 137.5),
  travauxDiversARepartir: v(986.51, 716.34, 679.77, 305.37, 0),
  clauseGasoil: v(173.7, 126.13, 119.69, 53.78, 0),
  recolte: v(2503.28, 1817.72, 1699.4, 739.4, 0),
  msa: v(1046.28, 759.74, 720.96, 323.87, 251.15),
  fermagesBaux: v(4039.09, 2932.93, 2783.19, 1250.28, 969.53),
  assurances: v(349.83, 254.03, 241.06, 108.29, 83.97),
  telephoneInternet: v(219.3, 159.24, 151.11, 67.88, 52.64),
  centreComptable: v(403.05, 292.67, 277.73, 124.76, 96.75),
  taxesAfr: v(194.1, 140.94, 133.75, 60.08, 46.59),
  impots: v(86.01, 62.45, 59.27, 26.62, 20.65),
  diversFraisGeneraux: v(260.26, 188.98, 179.33, 80.56, 62.47),
};
const INTRANTS = [
  "engrais", "compostsFientes", "semences", "desherbants", "fongicides", "insecticides", "antilimaces",
  "autresPhytos", "glyphosate", "oligos", "caoMgoAnalyseTerre", "diversARepartir", "diversIntrants", "assuranceGrele",
] as const;
const PRESTATIONS = ["travailDuSol", "autresTravaux", "travauxDiversARepartir", "clauseGasoil", "recolte"] as const;
const FG = ["msa", "fermagesBaux", "assurances", "telephoneInternet", "centreComptable", "taxesAfr", "impots", "diversFraisGeneraux"] as const;

function colonne(i: number): ColonneSource {
  const g = (k: keyof typeof D) => D[k][i];
  const s = (ks: readonly (keyof typeof D)[]) => ks.reduce((a, k) => a + g(k), 0);
  const surface = g("surfacePacHa");
  const ca = s(["ventesNettesDeGrainEur", "pailleFoinEur", "aidesPacEur", "indemniteGreleEur"]);
  const it = s(INTRANTS);
  const mb = ca - it;
  const res = mb - s(PRESTATIONS) - s(FG);
  const t = g("tonnageLivreT");
  return {
    id: `rec${String(i).padStart(14, "0")}`,
    nomCulture: NOMS[i],
    ordre: i + 1,
    couleur: "#000000",
    aVerifier: [],
    ...Object.fromEntries(Object.keys(D).map((k) => [k, g(k as keyof typeof D)])),
    rendementTHa: t ? t / surface : undefined,
    prixUnitaireEurT: t ? g("ventesNettesDeGrainEur") / t : undefined,
    totalChiffreDaffairesEur: ca,
    totalIntrants: it,
    intrantsParHa: it / surface,
    margeBrute: mb,
    margeBruteParHa: mb / surface,
    totalPrestations: s(PRESTATIONS),
    totalFraisGeneraux: s(FG),
    resultatAvantImpots: res,
    resultatParHa: res / surface,
  };
}

const COLS = NOMS.map((_, i) => colonne(i));
const CAMPAGNE = { bonusTsaNonReparti: 1518.45, aVerifier: [] };

function trouver(compte: ReturnType<typeof construireCompte>, libelle: string, bloc?: string): Ligne {
  const l = compte.blocs.filter((b) => !bloc || b.titre === bloc).flatMap((b) => b.lignes).find((x) => x.libelle === libelle);
  if (!l) throw new Error(`ligne ${libelle} introuvable`);
  return l;
}

describe("compte d'exploitation 2024 / 2025 (FARM 24-25)", () => {
  const compte = construireCompte([...COLS].reverse(), CAMPAGNE);

  it("colonnes dans l'ordre des cultures", () => {
    expect(compte.cultures.map((c) => c.nom)).toEqual(NOMS);
  });

  it("CA total = 102 587,70", () => {
    expect(trouver(compte, "Total chiffre d'affaires").total.valeur).toBeCloseTo(102587.7, 2);
  });

  it("Bonus TSA : colonne Total seulement, ajouté aux prestations", () => {
    const tsa = trouver(compte, "Autres travaux Bonus TSA");
    expect(tsa.total.valeur).toBe(1518.45);
    expect(tsa.cultures.every((c) => c.valeur === null)).toBe(true);
    expect(trouver(compte, "Total prestations").total.valeur).toBeCloseTo(24120.9 + 1518.45, 2);
  });

  it("résultat total = 6 758,48 (résultat des cultures − Bonus TSA ; = FARM depuis la correction des centimes du 10/12)", () => {
    expect(trouver(compte, "Résultat avant impôts", "Résultat avant impôts").total.valeur).toBeCloseTo(6758.48, 2);
  });

  it("rendement et prix : pas de total ; surface et tonnage : sommés", () => {
    expect(trouver(compte, "Rendement (t/ha)").total.valeur).toBeNull();
    expect(trouver(compte, "Prix unitaire (€/t)").total.valeur).toBeNull();
    expect(trouver(compte, "Surface PAC (ha)").total.valeur).toBeCloseTo(63.98, 2);
    expect(trouver(compte, "Tonnage livré (t)").total.valeur).toBeCloseTo(340.758, 3);
  });

  it("par ha et % du CA de la colonne Total", () => {
    const res = 6758.48;
    expect(trouver(compte, "Résultat par ha").total.valeur).toBeCloseTo(res / 63.98, 1);
    const pct = compte.blocs.find((b) => b.titre === "Résultat avant impôts")!.lignes[2];
    expect(pct.total.valeur).toBeCloseTo((100 * res) / 102587.7, 2);
    // Jachère : CA 1 340,34, résultat négatif
    expect(pct.cultures[4].valeur).toBeLessThan(0);
  });

  it("affichage : euro arrondi, tirets, signes", () => {
    const ca = trouver(compte, "Total chiffre d'affaires").total;
    expect(afficherCellule(ca, "eur").texte.replace(/\s/g, " ")).toBe("102 588");
    expect(afficherCellule({ valeur: 0, aVerifier: false }, "eur").texte).toBe("—");
    expect(afficherCellule({ valeur: 0.004, aVerifier: false }, "ha").texte).toBe("—");
    expect(afficherCellule({ valeur: -12.4, aVerifier: false }, "eur", true)).toEqual({ texte: "-12", etat: "negatif" });
    expect(afficherCellule({ valeur: 12.345, aVerifier: false }, "pct").texte).toBe("12,3 %");
  });
});

describe("données imparfaites", () => {
  it("un champ à vérifier rend la cellule et le total « à vérifier », sans planter", () => {
    const cols = COLS.map((c, i) => (i === 1 ? { ...c, engrais: undefined, aVerifier: [{ cle: "engrais" }] } : c));
    const compte = construireCompte(cols, CAMPAGNE);
    const engrais = trouver(compte, "Engrais");
    expect(engrais.cultures[1].aVerifier).toBe(true);
    expect(engrais.total.aVerifier).toBe(true);
    expect(afficherCellule(engrais.total, "eur").texte).toBe("à vérifier");
    // Le reste est intact
    expect(trouver(compte, "Semences").total.aVerifier).toBe(false);
  });

  it("culture sans surface ni montant : pas de colonne ; culture sans surface avec montant : gardée", () => {
    const vide: ColonneSource = { id: "recVIDE0000000000", nomCulture: "Tournesol", aVerifier: [] };
    const orpheline: ColonneSource = { id: "recORPH0000000000", nomCulture: "Pois", aVerifier: [], semences: 100 };
    const compte = construireCompte([...COLS, vide, orpheline], CAMPAGNE);
    expect(compte.cultures.map((c) => c.nom)).toEqual([...NOMS, "Pois"]);
    expect(trouver(compte, "Résultat par ha").cultures[5].valeur).toBeNull();
  });

  it("campagne vide : tableau sans colonne, totaux à zéro", () => {
    const compte = construireCompte([], { aVerifier: [] });
    expect(compte.cultures).toEqual([]);
    expect(trouver(compte, "Total chiffre d'affaires").total.valeur).toBe(0);
  });
});

/** 2024 / 2025 sert aussi de campagne précédente, mêmes surfaces. */
describe("compte prévisionnel à partir des chiffres 2024 / 2025", () => {
  const base = baseBudget({ cultures: COLS, precedente: CAMPAGNE, culturesPrecedentes: COLS });
  const val = (b: ReturnType<typeof construireBudget>, libelle: string) => trouver(b, libelle).total.valeur;

  it("rien de tapé : mêmes totaux que le FARM", () => {
    const b = construireBudget(base, {});
    expect(val(b, "Total chiffre d'affaires")).toBeCloseTo(102587.7, 2);
    expect(val(b, "Résultat avant impôts")).toBeCloseTo(val(construireCompte(COLS, CAMPAGNE), "Résultat avant impôts")!, 2);
    expect(val(b, "Résultat avant impôts")).toBeCloseTo(6758.48, 1);
  });

  it("valeurs tapées : tonnage, ventes, marge et résultat recalculés ; 0 remplace la grise", () => {
    const ble = COLS[0].id;
    const b = construireBudget(base, { [cleCase(ble, "Rendement (t/ha)")]: 7.5, [cleCase(ble, "Prix unitaire (€/t)")]: 185, [cleCase(ble, "Engrais")]: 0, [CASE_TSA]: -100 });
    expect(trouver(b, "Tonnage livré (t)").cultures[0].valeur).toBeCloseTo(21.58 * 7.5, 6);
    expect(trouver(b, "Ventes nettes de grain").cultures[0].valeur).toBeCloseTo(21.58 * 7.5 * 185, 6);
    expect(trouver(b, "Total intrants").cultures[0].valeur).toBeCloseTo(COLS[0].totalIntrants! - 5893.75, 2);
    const gain = 21.58 * 7.5 * 185 - 24548.65 + 5893.75 + 1518.45 + 100;
    expect(val(b, "Résultat avant impôts")).toBeCloseTo(6758.48 + gain, 1);
  });

  it("grain non vendu = livré − vendu ; ligne absente si les ventes ne sont pas connues (budget)", () => {
    const col = (id: string, livre: number, vendu?: number) => ({ id, aVerifier: [], tonnageLivreT: livre, quantiteVendueT: vendu });
    const c = construireCompte([col("a", 102.558, 50), col("b", 57.812, 57.812)], { aVerifier: [] });
    const l = trouver(c, "Grain non vendu (t)");
    expect(l.total.valeur).toBeCloseTo(52.558, 3);
    expect(l.cultures[1].valeur).toBeCloseTo(0, 3);
    const budget = construireCompte([col("a", 10)], { aVerifier: [] });
    expect(budget.blocs[0].lignes.map((x) => x.libelle)).not.toContain("Grain non vendu (t)");
  });
});
