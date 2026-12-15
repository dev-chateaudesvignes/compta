import { describe, expect, it } from "vitest";
import type { ChampCalc, ParcelleCalc } from "@/lib/calculs/admin";
import { propositionsReport, type PropositionReport } from "@/lib/calculs/stock";
import {
  campagneAPreparer,
  culturesProposees,
  lignesDeDepart,
  planChamps,
  planCloture,
  planReport,
  sourcesChamps,
  surfaceGrise,
  validerChamps,
  validerReport,
} from "./campagne";

const rec = (x: string) => `rec${x.padEnd(14, "0")}`;
const camp = (annee: number, c: Partial<{ statut: string; synthese: string[]; achats: string[]; stockProduit: string[] }> = {}) => ({
  id: `c${annee}`,
  nom: `${annee - 1} / ${annee}`,
  anneeDeRecolte: annee,
  statut: "Terminée",
  synthese: ["s"],
  achats: ["a"],
  stockProduit: ["p"],
  ...c,
});
const vide = { synthese: [], achats: [], stockProduit: [] };

describe("campagne à préparer", () => {
  it("la suivante de la dernière campagne commencée", () => {
    const r = campagneAPreparer([camp(2008, vide), camp(2026), camp(2027, { statut: "En cours" })])!;
    expect([r.precedente.id, r.nom, r.existante]).toEqual(["c2027", "2027 / 2028", undefined]);
  });
  it("existe déjà sans cultures ni stock : complétée (cas de 2026 / 2027)", () => {
    const r = campagneAPreparer([camp(2026), camp(2027, { ...vide, statut: "En cours" })])!;
    expect([r.precedente.id, r.existante?.id]).toEqual(["c2026", "c2027"]);
  });
  it("assistant interrompu (« À venir ») : reprise, même si presque tout est écrit", () => {
    expect(campagneAPreparer([camp(2026), camp(2027, { statut: "À venir" })])!.existante?.id).toBe("c2027");
  });
  it("assolement enregistré avant l'assistant (cultures sans stock ni achat) : à compléter", () => {
    expect(campagneAPreparer([camp(2026), camp(2027, { ...vide, synthese: ["s"], statut: "En cours" })])!.existante?.id).toBe("c2027");
  });
  it("aucune campagne : rien", () => expect(campagneAPreparer([camp(2008, vide)])).toBeNull());
});

const parcelles: ParcelleCalc[] = [
  { id: rec("P1"), section: "ZC 1", surfacePacHa: 4, aVerifier: [] },
  { id: rec("P2"), section: "ZC 2", surfacePacHa: 6, aVerifier: [] },
];
const champ = (id: string, nom: string, ps: string[], ha?: number): ChampCalc => ({ id, nom, parcelles: ps, surfacePacHa: ha, aVerifier: [] });

describe("champs", () => {
  const precedents = [champ("a", "Pommier", [rec("P1")], 3.9), champ("b", "Puisot", [rec("P2")], 6)];

  it("surface de l'année précédente ; somme des parcelles si elles changent ; parcelle partagée divisée", () => {
    const sources = sourcesChamps(precedents, []);
    const l = lignesDeDepart(sources);
    const r = validerChamps(l, sources, parcelles);
    expect(r.ok && r.champs.map((c) => [c.nom, c.surfacePacHa])).toEqual([["Puisot", 6], ["Pommier", 3.9]]);
    const l2 = l.map((x) => (x.cle === "a" ? { ...x, parcelles: [rec("P1"), rec("P2")] } : x));
    expect(surfaceGrise(l2[1], l2, sources, parcelles)).toBe(7); // 4 + 6 ÷ 2
  });
  it("erreurs : aucun champ, nom vide ou en double, surface à 0", () => {
    const sources = sourcesChamps(precedents, []);
    const l = lignesDeDepart(sources);
    expect(validerChamps(l.map((x) => ({ ...x, repris: false })), sources, parcelles)).toMatchObject({ ok: false, bandeau: "Reprenez au moins un champ." });
    const neuf = { cle: "n1", nouveau: true, repris: true, parcelles: [], surface: "0" };
    expect(validerChamps([...l, { ...neuf, nom: " pommier " }], sources, parcelles)).toMatchObject({
      ok: false,
      erreurs: { n1: { nom: "Un champ porte déjà ce nom.", surface: "La surface ne peut pas être à 0." } },
    });
    expect(validerChamps([...l, { ...neuf, nom: "", surface: "1,5" }], sources, parcelles)).toMatchObject({ erreurs: { n1: { nom: "Indiquez le nom du champ." } } });
  });
  it("campagne qui a déjà des champs : les siens priment et restent repris", () => {
    const sources = sourcesChamps(precedents, [champ("x", "pommier", [rec("P1")], 4.1)]);
    const l = lignesDeDepart(sources);
    expect(l.map((x) => [x.cle, x.repris])).toEqual([["b", false], ["x", true]]);
    const r = validerChamps(l.map((x) => ({ ...x, repris: false })), sources, parcelles);
    expect(r.ok && r.champs).toEqual([{ nom: "pommier", parcelles: [rec("P1")], surfacePacHa: 4.1 }]);
  });
  it("plan rejouable : rien à écrire la deuxième fois", () => {
    const voulus = [{ nom: "Pommier", parcelles: [rec("P1")], surfacePacHa: 3.9 }, { nom: "Neuf", parcelles: [], surfacePacHa: 1 }];
    expect(planChamps([precedents[0]], voulus)).toEqual({ creer: [voulus[1]], modifier: [] });
    expect(planChamps([champ("a", "Pommier", [], 3.9)], [voulus[0]]).modifier).toHaveLength(1);
  });
});

describe("cultures", () => {
  const cultures = [
    { id: "ble", nom: "Blé", ordre: 1, affichee: true },
    { id: "soja", nom: "Soja", ordre: 2, affichee: false },
    { id: "pois", nom: "Pois", ordre: 3, affichee: false },
  ];
  it("celles de l'année précédente cochées, même masquées", () => {
    expect(culturesProposees(cultures, new Set(["soja"]), new Set()).map((c) => [c.id, c.cochee])).toEqual([["ble", false], ["soja", true]]);
  });
  it("campagne déjà assolée : ses cultures, qui ne se décochent pas", () => {
    expect(culturesProposees(cultures, new Set(["soja"]), new Set(["ble"])).map((c) => [c.id, c.cochee, c.verrouillee])).toEqual([["ble", true, true]]);
  });
});

const prop = (id: string, quantite: number, valeurEur: number | null, pmp: number | null = valeurEur && valeurEur / quantite): PropositionReport => ({
  produitId: `p${id}`, stockProduitId: `s${id}`, nom: { valeur: id, aVerifier: false }, famille: "Engrais", unite: "kg", quantite, valeurEur, pmp, stockAu3006Eur: valeurEur, aVerifier: false,
});

describe("report de stock", () => {
  it("vide = proposition ; quantité tapée au prix moyen ; 0 = pas reporté", () => {
    const r = validerReport([prop("A", 37, 183), prop("B", 10, 50), prop("C", 5, 20)], { sB: "8", sC: "0" });
    expect(r.ok && r.reports.map((x) => [x.nom, x.quantite, x.valeurEur])).toEqual([["A", 37, 183], ["B", 8, 40]]);
  });
  it("quantité illisible ou négative, prix inconnu : refusés", () => {
    const r = validerReport([prop("A", 1, 1), prop("B", 1, 1), prop("C", 0, 0, null)], { sA: "abc", sB: "-2", sC: "3" });
    expect(!r.ok && Object.keys(r.erreurs)).toEqual(["sA", "sB", "sC"]);
  });
  it("plan rejouable : clés AANN-R01, pas de doublon, ligne en trop retirée", () => {
    const v = (id: string) => ({ produitId: `p${id}`, stockProduitId: `s${id}`, nom: id, famille: null, quantite: 2, valeurEur: 3 });
    const neuf = planReport(2028, [], [v("A"), v("B")]);
    expect(neuf.creer.map((x) => x.cle)).toEqual(["2728-R01", "2728-R02"]);
    const enBase = [
      { id: "l1", cleFacture: "2728-R01", stockProduit: "sA", quantite: 2, montantProduitEur: 3 },
      { id: "l2", cleFacture: "2728-R02", stockProduit: "sA", quantite: 2, montantProduitEur: 3 },
      { id: "l3", cleFacture: "main" },
    ];
    const r = planReport(2028, enBase, [v("A"), v("B")]);
    expect([r.creer.map((x) => x.cle), r.modifier, r.supprimer]).toEqual([["2728-R03"], [], ["l2"]]);
  });

  const stock = { id: "s1", produit: "p1", nomProduit: "Urée", unite: "kg", ouvertureQte: 100, ouvertureEur: 50, stockAu3006Qte: 0, stockAu3006Eur: 0, aVerifier: [] };
  const achat = { id: "a1", type: "Intrants", destination: "Mis en stock", stockProduit: "s1", date: "2026-09-01", quantite: 100, montantTotal: 70, aVerifier: [] };
  const usage = { id: "u1", stockProduit: "s1", numeroSortie: "S-1", date: "2026-10-01", quantite: 50, montantEur: 30, aVerifier: [] };

  it("campagne en cours : le disponible calculé, pas le stock au 30/06 de la base (0)", () => {
    const e = { stocks: [stock], achats: [achat], usages: [usage] };
    expect(propositionsReport({ ...e, campagne: { statut: "En cours" } })[0]).toMatchObject({ quantite: 150, valeurEur: 90 });
    expect(propositionsReport({ ...e, campagne: { statut: "Terminée" } })).toEqual([]);
  });
  it("campagne en cours : sortie au-delà du stock, proposée à 0 et « à vérifier »", () => {
    const e = { stocks: [stock], achats: [], usages: [{ ...usage, quantite: 120 }] };
    expect(propositionsReport({ ...e, campagne: { statut: "En cours" } })[0]).toMatchObject({ quantite: 0, valeurEur: 0, aVerifier: true });
  });
  it("clôture : stock au 30/06 = report, sur une seule ligne", () => {
    const achats = [
      { id: "r", type: "Report stock", destination: "Mis en stock", stockProduit: "s1", date: "2026-07-01", stockAu3006Qte: 5, stockAu3006Eur: 2 },
      { id: "a", type: "Intrants", destination: "Mis en stock", stockProduit: "s1", date: "2026-09-01" },
      { id: "u", type: "Intrants", destination: "Usage immédiat", stockProduit: "s1", date: "2026-11-01" },
    ];
    const reports = [{ produitId: "p1", nom: "Urée", famille: null, quantite: 150, valeurEur: 90 }];
    const plan = planCloture([stock], achats, reports);
    expect(plan).toEqual([{ id: "r", quantite: 0, valeurEur: 0 }, { id: "a", quantite: 150, valeurEur: 90 }]);
    const apres = achats.map((a) => ({ ...a, stockAu3006Qte: a.id === "a" ? 150 : 0, stockAu3006Eur: a.id === "a" ? 90 : 0 }));
    expect(planCloture([stock], apres, reports)).toEqual([]);
  });
});
