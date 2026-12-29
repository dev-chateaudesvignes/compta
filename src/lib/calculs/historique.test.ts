import { describe, expect, it } from "vitest";
import { construireHistorique, graduations, type CampagneHistorique } from "./historique";

const ligne = (id: string, culture: string, ordre: number, ca: number, prestations: number) => ({
  id, culture, nomCulture: culture, ordre, aVerifier: [], surfacePacHa: 10,
  totalChiffreDaffairesEur: ca, totalPrestations: prestations, resultatAvantImpots: ca - prestations,
});
const CAMPAGNES: CampagneHistorique[] = [
  { nom: "2024 / 2025", bonusTsaNonReparti: 100, aVerifier: [], lignes: [ligne("s1", "Colza", 2, 500, 200), ligne("s2", "Blé", 1, 1000, 300)] },
  { nom: "2025 / 2026", bonusTsaNonReparti: -50, aVerifier: [], lignes: [ligne("s3", "Blé", 1, 800, 400)] },
];

describe("construireHistorique", () => {
  const h = construireHistorique(CAMPAGNES);
  it("Total d'abord, puis les cultures par ordre", () => {
    expect(h.campagnes).toEqual(["2024 / 2025", "2025 / 2026"]);
    expect(h.series.map((s) => s.nom)).toEqual(["Total", "Blé", "Colza"]);
  });
  it("total = Synthèse, Bonus TSA compris", () => {
    expect(h.series[0].valeurs.totalPrestations.map((c) => c.valeur)).toEqual([600, 350]);
    expect(h.series[0].valeurs.resultatAvantImpots.map((c) => c.valeur)).toEqual([900, 450]);
  });
  it("culture absente une année : vide", () => {
    expect(h.series[2].valeurs.totalChiffreDaffairesEur.map((c) => c.valeur)).toEqual([500, null]);
  });
});

describe("graduations", () => {
  it("rondes, 0 compris, couvrent les valeurs", () => {
    expect(graduations([102588, 80237])).toEqual([0, 50000, 100000, 150000]);
    expect(graduations([24928, -7939])).toEqual([-10000, 0, 10000, 20000, 30000]);
    expect(graduations([0, 0])).toEqual([0]);
  });
});
