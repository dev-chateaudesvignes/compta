import { describe, expect, it } from "vitest";
import { TABLES } from "@/lib/airtable/fields";
import { validerBudget } from "@/lib/formulaires/budget";
import { baseBudget, CASE_TSA, cleCase, construireBudget, nomNouveauBudget, POSTES } from "./budget";

const col = (id: string, o: object) => ({ id, culture: "ble", nomCulture: "Blé", surfacePacHa: 10, aVerifier: [], ...o });

describe("valeurs grises", () => {
  const grises = (c: object, p: object) => baseBudget({ campagne: {}, cultures: [col("C", c)], precedente: { bonusTsaNonReparti: -50 }, culturesPrecedentes: [col("P", p)] }).grises;
  it("la campagne, sinon la précédente", () => {
    const g = grises({ engrais: 100, semences: 0 }, { engrais: 900, semences: 80, rendementTHa: 7 });
    expect(g[cleCase("C", "Engrais")]).toBe(100);
    expect(g[cleCase("C", "Semences")]).toBe(80);
    expect(g[cleCase("C", "Rendement (t/ha)")]).toBe(7);
    expect(g[cleCase("C", "Oligos")]).toBeUndefined();
    expect(g[CASE_TSA]).toBe(-50);
  });
  it("récolte vendue en partie : prix = ventes ÷ quantité vendue", () => {
    const g = grises({}, { prixUnitaireEurT: 97.5, ventesNettesDeGrainEur: 10000, quantiteVendueT: 50 });
    expect(g[cleCase("C", "Prix unitaire (€/t)")]).toBe(200);
  });
  it("valeur « à vérifier » dans la base : pas proposée", () => {
    expect(grises({ engrais: 100, aVerifier: [{ cle: "engrais" }] }, {})[cleCase("C", "Engrais")]).toBeUndefined();
  });
});

describe("tableau", () => {
  it("surface à vérifier : résultat à vérifier, pas un chiffre faux", () => {
    const base = baseBudget({ campagne: {}, cultures: [col("C", { engrais: 5, aVerifier: [{ cle: "surfacePacHa" }] })], culturesPrecedentes: [] });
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
