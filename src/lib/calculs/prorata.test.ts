import { describe, expect, it } from "vitest";
import { repartirAchat } from "./achats";
import { auPlusFortReste } from "./prorata";
import { repartirSortie } from "./usages";
import { repartirAidePac } from "./ventes";

const somme = (l: number[]) => Math.round(l.reduce((a, x) => a + x, 0) * 1000) / 1000;
const cultures = [33.5, 33.5, 32.6, 0.4].map((surfaceHa, i) => ({ syntheseId: `s${i}`, surfaceHa }));
const cochees = cultures.map((c) => c.syntheseId);

describe("auPlusFortReste", () => {
  it("somme exacte, jamais de part de signe contraire", () => {
    expect(auPlusFortReste(100, [33.5, 33.5, 32.6, 0.4])).toEqual([34, 33, 33, 0]);
    expect(auPlusFortReste(-2, [1, 1, 1, 1])).toEqual([-1, -1, 0, 0]);
    expect(auPlusFortReste(100, [0, 0])).toEqual([0, 100]);
    expect(auPlusFortReste(10, [])).toEqual([]);
  });
});

describe("parts proposées", () => {
  it("sortie de stock : % entiers, total 100, aucun négatif (S-01)", () => {
    const r = repartirSortie({ quantite: 40, valeurEur: 80, unite: "kg", mode: "pct", cultures, cochees, saisies: {} });
    expect(r.erreur).toBeNull();
    expect(r.parts.every((p) => p.quantite >= 0)).toBe(true);
    expect(somme(r.parts.map((p) => p.quantite))).toBe(40);
  });
  it("achat de 0,02 € : aucune part négative (S-10)", () => {
    const r = repartirAchat({ montantEur: 0.02, mode: "eur", cultures, cochees, saisies: {} });
    expect(r.erreur).toBeNull();
    expect(r.parts.every((p) => p.montantEur >= 0)).toBe(true);
    expect(somme(r.parts.map((p) => p.montantEur))).toBe(0.02);
  });
  it("achat : part de signe contraire refusée, avoir accepté (S-11)", () => {
    const avec = (montantEur: number, a: number, b: number) => repartirAchat({ montantEur, mode: "eur", cultures, cochees, saisies: { s0: a, s1: b } }).erreur;
    expect(avec(100, 200, -100)).toBe("negatif");
    expect(avec(-100, -200, 100)).toBe("negatif");
    expect(avec(-100, -60, -40)).toBeNull();
  });
  it("aide PAC : 0,001 € = montant vide (S-09) ; petits montants sans part négative", () => {
    expect(repartirAidePac({ montantEur: 0.001, cultures, saisies: {} }).erreurs).toContain("montant");
    const r = repartirAidePac({ montantEur: 0.02, cultures, saisies: {} });
    expect(r.parts.every((p) => p.retenueEur >= 0)).toBe(true);
    expect(r.resteEur).toBe(0);
  });
});
