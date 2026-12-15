import { describe, expect, it } from "vitest";
import { TABLES } from "@/lib/airtable/fields";
import { validerBudget } from "@/lib/formulaires/budget";
import { aActualiser, baseBudget, baseFigee, CASE_TSA, cleCase, construireBudget, figer, nomNouveauBudget, POSTES } from "./budget";

const col = (id: string, o: object) => ({ id, culture: "ble", nomCulture: "Blé", surfacePacHa: 10, aVerifier: [], ...o });

describe("valeurs grises", () => {
  const grises = (c: object, p: object) => baseBudget({ cultures: [col("C", c)], precedente: { bonusTsaNonReparti: -50 }, culturesPrecedentes: [col("P", p)] }).grises;
  it("montants de l'an dernier ramenés à la surface ; rendement, prix et Bonus TSA tels quels", () => {
    const g = grises({ surfacePacHa: 5 }, { surfacePacHa: 20, engrais: 4000, aidesPacEur: 800, rendementTHa: 7, prixUnitaireEurT: 180 });
    expect(g[cleCase("C", "Engrais")]).toBe(1000);
    expect(g[cleCase("C", "Aides PAC")]).toBe(200);
    expect(g[cleCase("C", "Rendement (t/ha)")]).toBe(7);
    expect(g[cleCase("C", "Prix unitaire (€/t)")]).toBe(180);
    expect(g[cleCase("C", "Oligos")]).toBeUndefined();
    expect(g[CASE_TSA]).toBe(-50);
  });
  it("orge et blé 2026 / 2027 (V-10)", () => {
    expect(grises({ surfacePacHa: 6.05 }, { surfacePacHa: 21, engrais: 4855.9 })[cleCase("C", "Engrais")]).toBeCloseTo(1398.96, 1);
    expect(grises({ surfacePacHa: 31.75 }, { surfacePacHa: 15.81, engrais: 4262.2 })[cleCase("C", "Engrais")]).toBeCloseTo(8559.45, 1);
  });
  it("les achats de la campagne en cours ne comptent pas (V-10)", () => {
    expect(grises({ engrais: 500 }, { engrais: 4000 })[cleCase("C", "Engrais")]).toBe(4000);
    expect(grises({ engrais: 500 }, {})[cleCase("C", "Engrais")]).toBeUndefined();
  });
  it("récolte vendue en partie : prix = ventes ÷ quantité vendue", () => {
    const g = grises({}, { prixUnitaireEurT: 97.5, ventesNettesDeGrainEur: 10000, quantiteVendueT: 50 });
    expect(g[cleCase("C", "Prix unitaire (€/t)")]).toBe(200);
  });
  it("valeur ou surface « à vérifier » dans la base : pas proposée", () => {
    expect(grises({}, { engrais: 100, aVerifier: [{ cle: "engrais" }] })[cleCase("C", "Engrais")]).toBeUndefined();
    expect(grises({}, { engrais: 100, aVerifier: [{ cle: "surfacePacHa" }] })[cleCase("C", "Engrais")]).toBeUndefined();
  });
});

describe("tableau", () => {
  it("surface à vérifier : résultat à vérifier, pas un chiffre faux", () => {
    const base = baseBudget({ cultures: [col("C", { engrais: 5, aVerifier: [{ cle: "surfacePacHa" }] })], culturesPrecedentes: [] });
    const l = construireBudget(base, {}).blocs.flatMap((b) => b.lignes).find((x) => x.libelle === "Résultat avant impôts")!;
    expect(l.total.aVerifier).toBe(true);
  });
  it("postes = options de la base", () => {
    expect([...POSTES].sort()).toEqual([...TABLES.budgetValeurs.fields.poste.choices].sort());
  });
  it("nom : un seul « Budget du » par jour, puis (2), (3)", () => {
    expect(nomNouveauBudget("2026-12-15", [])).toBe("Budget du 15/12/2026");
    expect(nomNouveauBudget("2026-12-15", ["Budget du 15/12/2026", "Budget du 15/12/2026 (2)"])).toBe("Budget du 15/12/2026 (3)");
  });
});

describe("budget figé", () => {
  const base = (o: object) => baseBudget({ cultures: [col("C", {})], culturesPrecedentes: [col("P", { rendementTHa: 7.126, engrais: 100, ...o })] });
  it("garde surfaces et valeurs, signale un changement des comptes", () => {
    const f = figer(base({}));
    expect(f).toEqual({ surfaces: { C: 10 }, grises: { [cleCase("C", "Rendement (t/ha)")]: 7.13, [cleCase("C", "Engrais")]: 100 } });
    expect(aActualiser(f, base({}))).toBe(false);
    for (const o of [{ engrais: 120 }, { surfacePacHa: 9 }, { semences: 5 }, { engrais: 0 }]) expect(aActualiser(f, base(o))).toBe(true);
    const fige = baseFigee(f, [...base({}).colonnes, { ...base({}).colonnes[0], id: "NEUVE" }]);
    expect(fige.colonnes.map((c) => [c.id, c.surfacePacHa])).toEqual([["C", 10]]);
  });
});

describe("validerBudget", () => {
  const v = (cases: Record<string, string>, nom = "B") => validerBudget({ nom, cases }, ["C"]);
  it("nombres, case vidée, Bonus TSA", () => {
    const r = v({ [cleCase("C", "Engrais")]: "1 234,567", [cleCase("C", "Semences")]: " ", [CASE_TSA]: "-12" });
    expect(r.ok && r.valeurs.cases.map((c) => [c.syntheseId, c.poste, c.valeur])).toEqual([["C", "Engrais", 1234.57], ["C", "Semences", null], [null, "Bonus TSA", -12]]);
  });
  it("erreurs : point, texte, rendement négatif, culture inconnue, nom vide", () => {
    const r = v({ [cleCase("C", "Engrais")]: "12.5", [cleCase("C", "Semences")]: "abc", [cleCase("C", "Rendement (t/ha)")]: "-1", [cleCase("X", "Engrais")]: "5" }, " ");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erreurs.cases?.[cleCase("C", "Engrais")]).toBe("Pas de point : écrivez 12,5.");
    expect(Object.keys(r.erreurs.cases!)).toHaveLength(4);
    expect(r.erreurs.nom).toBeTruthy();
    expect(r.bandeau).toContain("5 erreurs");
  });
});
