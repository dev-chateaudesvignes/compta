import { describe, expect, it } from "vitest";
import { ACHATS_2425, OUVERTURE_2526, STOCK_2425 } from "./achats.donnees-2425";
import {
  campagnePrecedenteCourte,
  mouvementsDuStock,
  recalculerSorties,
  rejouerStock,
  type Mouvement,
  controleReport,
  erreursSortie,
  etatStock,
  propositionsReport,
  stockDeLaFamille,
  stocksDisponibles,
  valeurReport,
  valeurSortie,
  type AchatStockCalc,
  type StockProduitCalc,
  type UsageStockCalc,
} from "./stock";

const r2 = (x: number | null | undefined) => (x == null ? null : Math.round(x * 100) / 100);

// ---------- Base de travail, Stock produit 2024 / 2025 et ouvertures 2025 / 2026 (lecture seule, 10/12/2026) ----------

const STOCKS: StockProduitCalc[] = STOCK_2425.map(
  ([nom, famille, unite, ouvQ, ouvE, achQ, achE, pmp, q3006, e3006, dernier]) => ({
    id: `sp${nom}`,
    produit: `p${nom}`,
    nomProduit: nom,
    famille,
    unite,
    ouvertureQte: ouvQ,
    ouvertureEur: ouvE,
    acheteQte: achQ,
    acheteEur: achE,
    prixMoyenPondereEurUnite: pmp ?? undefined,
    stockAu3006Qte: q3006,
    stockAu3006Eur: e3006,
    dernierAchat: dernier ?? undefined,
    aVerifier: [],
  }),
);
const ACHATS: AchatStockCalc[] = ACHATS_2425.filter((a) => a[9]).map(
  ([cle, , date, type, , montant, qte, dest, , produit]) => ({
    id: `rec${cle}`,
    date: date ?? undefined,
    type,
    destination: dest ?? undefined,
    stockProduit: `sp${produit}`,
    quantite: qte ?? undefined,
    montantTotal: montant,
    aVerifier: [],
  }),
);
const STOCKS_2526: StockProduitCalc[] = OUVERTURE_2526.map(([nom, q, e]) => ({
  id: `sp26${nom}`,
  produit: `p${nom}`,
  nomProduit: nom,
  ouvertureQte: q,
  ouvertureEur: e,
  aVerifier: [],
}));
const CLOSE = { nom: "2024 / 2025", statut: "Terminée" };
const EN_COURS = { nom: "2024 / 2025", statut: "En cours" };
const sp = (nom: string) => STOCKS.find((s) => s.nomProduit === nom)!;

describe("stock 2024 / 2025 (campagne close : stock au 30/06)", () => {
  const entree = { stocks: STOCKS, achats: ACHATS, usages: [] as UsageStockCalc[], campagne: CLOSE };

  it("tableau Engrais : Urée 46, acheté 7 572,72 €, 3 000 kg au 30 juin, PMP 0,454", () => {
    const t = stockDeLaFamille({ ...entree, famille: "Engrais" });
    expect(t.mode).toBe("30/06");
    const uree = t.lignes.find((l) => l.produit.valeur === "Urée 46")!;
    expect(uree.dateAchat.valeur).toBe("31/10/2024");
    expect(uree.acheteEur.valeur).toBe(7572.72);
    expect(uree.enStockQte.valeur).toBe(3000);
    expect(uree.enStockEur.valeur).toBe(1362);
    expect(uree.unite).toBe("kg");
    expect(uree.pmp.valeur).toBe(0.454);
  });

  it("produit seulement reporté : « report 23/24 », Acheté (€) = valeur reportée (maquette Avadex 480)", () => {
    const t = stockDeLaFamille({ ...entree, famille: "Désherbants" });
    const avadex = t.lignes.find((l) => l.produit.valeur === "Avadex 480")!;
    expect(avadex.dateAchat.valeur).toBe("report 23/24");
    expect(avadex.acheteEur.valeur).toBe(1132.78);
    expect(avadex.enStockQte.valeur).toBe(7);
    expect(avadex.enStockEur.valeur).toBe(152.75);
    // Triés par nom, seulement les produits en stock.
    const noms = t.lignes.map((l) => l.produit.valeur!);
    expect([...noms].sort((a, b) => a.localeCompare(b, "fr"))).toEqual(noms);
    expect(t.lignes.every((l) => (l.enStockQte.valeur ?? 0) > 0)).toBe(true);
  });

  it("Ironmax Pro : report + achat, PMP 4,6465625 €/kg, 120 kg au 30 juin ; sortie de 10 kg = 46,47 €", () => {
    const e = etatStock(sp("Ironmax Pro"), entree, CLOSE);
    expect(e.pmp.valeur).toBe(4.6465625);
    expect(e.enStockQte.valeur).toBe(120);
    expect(e.enStockEur.valeur).toBe(563.16);
    expect(valeurSortie(10, e.pmp.valeur)).toBe(46.47);
    const t = stockDeLaFamille({ ...entree, famille: "Antilimaces" });
    expect(t.lignes.find((l) => l.produit.valeur === "Ironmax Pro")!.acheteEur.valeur).toBe(1486.9); // 79 + 1 407,90
  });

  it("la formule Airtable « Prix moyen pondéré » n'est plus lue : PMP du rejeu (Agave 851 € / 120 l)", () => {
    const e = etatStock({ ...sp("Agave"), prixMoyenPondereEurUnite: 999 }, entree, EN_COURS);
    expect(e.pmp.valeur).toBeCloseTo(851 / 120, 12);
    expect(e.disponibleQte.valeur).toBe(120);
    expect(e.disponibleEur.valeur).toBe(851);
  });

  it("Σ stock au 30/06 = 5 695,28 € sur 33 produits (Campagnes.Stock au 30/06)", () => {
    const familles = [...new Set(STOCKS.map((s) => s.famille!))];
    const lignes = familles.flatMap((famille) => stockDeLaFamille({ ...entree, famille }).lignes);
    expect(lignes).toHaveLength(33);
    expect(r2(lignes.reduce((a, l) => a + (l.enStockEur.valeur ?? 0), 0))).toBe(5695.28);
  });

  it("famille sans stock : tableau vide (« Rien en stock au 30 juin »)", () => {
    expect(stockDeLaFamille({ ...entree, famille: "Assurance grêle" }).lignes).toEqual([]);
  });
});

describe("stock en cours de campagne : ouverture + achats mis en stock − sorties", () => {
  const sortie: UsageStockCalc = {
    id: "u1",
    date: "2025-03-01",
    stockProduit: "spUrée 46",
    quantite: 500,
    aVerifier: [],
  };
  const entree = { stocks: STOCKS, achats: ACHATS, usages: [sortie], campagne: EN_COURS };

  it("Urée 46 : 16 680 kg entrés, 500 kg sortis → 16 180 kg disponibles, valeur au PMP", () => {
    const e = etatStock(sp("Urée 46"), entree, EN_COURS);
    expect(e.entreesQte.valeur).toBe(16680);
    expect(e.sortiesQte.valeur).toBe(500);
    expect(e.disponibleQte.valeur).toBe(16180);
    expect(e.disponibleEur.valeur).toBe(7345.72);
    expect(e.enStockQte.valeur).toBe(16180);
    expect(stockDeLaFamille({ ...entree, famille: "Engrais" }).mode).toBe("disponible");
  });

  it("achat en usage immédiat : n'entre ni dans le disponible ni dans le PMP", () => {
    const s: StockProduitCalc = { id: "spX", nomProduit: "X", produit: "pX", ouvertureQte: 2, aVerifier: [] };
    const achats: AchatStockCalc[] = [
      {
        id: "a1",
        date: "2025-09-01",
        type: "Intrants",
        destination: "Usage immédiat",
        stockProduit: "spX",
        quantite: 10,
        montantTotal: 100,
        aVerifier: [],
      },
      {
        id: "a2",
        date: "2025-09-01",
        type: "Intrants",
        destination: "Mis en stock",
        stockProduit: "spX",
        quantite: 5,
        montantTotal: 60,
        aVerifier: [],
      },
      {
        id: "a3",
        date: "2025-09-01",
        type: "Intrants",
        stockProduit: "spX",
        quantite: 1,
        montantTotal: 12,
        aVerifier: [],
      },
    ];
    const e = etatStock(s, { achats, usages: [] }, EN_COURS);
    expect(e.disponibleQte.valeur).toBe(8); // 2 + 5 + 1 (sans destination : compté, signalé)
    expect(e.lignesSansDestination).toBe(1);
    expect(e.pmp.valeur).toBe(9); // (0 + 60 + 12) ÷ 8 : l'achat en usage immédiat n'y entre pas
    expect(e.aVerifier).toBe(true);
  });

  it("produits proposés dans Nouvel usage : disponible > 0 ; quantité sortie contrôlée", () => {
    const dispo = stocksDisponibles(entree);
    expect(dispo.some((e) => e.nom.valeur === "Urée 46")).toBe(true);
    expect(dispo.every((e) => (e.disponibleQte.valeur ?? 0) > 0)).toBe(true);
    expect(erreursSortie(null, 10)).toBe("vide");
    expect(erreursSortie(0, 10)).toBe("vide");
    expect(erreursSortie(10.001, 10)).toBe("superieure");
    expect(erreursSortie(10, 10)).toBeNull();
    expect(valeurSortie(null, 2)).toBeNull();
  });

  it("données imparfaites : sortie à vérifier → disponible à vérifier ; produit sans nom → à vérifier", () => {
    const u: UsageStockCalc = { id: "u2", stockProduit: "spUrée 46", aVerifier: [{ cle: "quantite" }] };
    const e = etatStock(sp("Urée 46"), { achats: ACHATS, usages: [u] }, EN_COURS);
    expect(e.disponibleQte.aVerifier).toBe(true);
    expect(e.disponibleEur.aVerifier).toBe(true);
    const sansNom = etatStock({ id: "spY", aVerifier: [] }, { achats: [], usages: [] }, EN_COURS);
    expect(sansNom.nom.aVerifier).toBe(true);
    expect(sansNom.pmp.valeur).toBeNull();
  });
});

describe("report de stock 2024 / 2025 → 2025 / 2026", () => {
  it("ouverture 25/26 = stock au 30/06/25, produit par produit (33 produits, 5 695,28 €)", () => {
    const c = controleReport(STOCKS, STOCKS_2526);
    expect(c.ecarts).toEqual([]);
    expect(c.stockAu3006Eur).toBe(5695.28);
    expect(c.ouvertureEur).toBe(5695.28);
    expect(c.nbProduits).toBe(33);
  });

  it("propositions de Nouvelle campagne : 33 produits, valeur = stock au 30/06 (€), sinon quantité × PMP", () => {
    const p = propositionsReport({ stocks: STOCKS, achats: ACHATS, usages: [] });
    expect(p).toHaveLength(33);
    expect(r2(p.reduce((a, x) => a + (x.valeurEur ?? 0), 0))).toBe(5695.28);
    const agave = p.find((x) => x.nom.valeur === "Agave")!;
    expect([agave.quantite, agave.valeurEur]).toEqual([37, 183]);
    expect(valeurReport(agave, 37)).toBe(183);
    expect(valeurReport(agave, 30)).toBe(148.38); // 30 × 183 / 37 (valeur restante ÷ quantité restante)
    expect(valeurReport(agave, null)).toBeNull();
  });

  it("un écart de report est détecté", () => {
    const faux = STOCKS_2526.map((s) => (s.nomProduit === "Agave" ? { ...s, ouvertureEur: 180 } : s));
    expect(controleReport(STOCKS, faux).ecarts.map((e) => e.nom.valeur)).toEqual(["Agave"]);
  });

  it("libellé de la campagne précédente", () => {
    expect(campagnePrecedenteCourte("2024 / 2025")).toBe("23/24");
    expect(campagnePrecedenteCourte("2000 / 2001")).toBe("99/00");
    expect(campagnePrecedenteCourte(undefined)).toBeNull();
  });
});

describe("prix moyen pondéré glissant : rejeu chronologique", () => {
  const entree = (id: string, date: string | null, quantite: number | null, montantEur: number): Mouvement => ({
    id,
    sens: "entree",
    date,
    quantite,
    montantEur,
  });
  const sortie = (id: string, date: string | null, quantite: number | null): Mouvement => ({
    id,
    sens: "sortie",
    date,
    quantite,
    montantEur: null,
  });

  it("exemple de Nardis : 100 kg / 200 €, sortie 50, 100 kg / 300 €, sortie 50", () => {
    const r = rejouerStock({
      ouvertureQte: 0,
      ouvertureEur: 0,
      mouvements: [
        entree("a1", "2025-09-01", 100, 200),
        sortie("s1", "2025-10-01", 50),
        entree("a2", "2025-11-01", 100, 300),
        sortie("s2", "2025-12-01", 50),
      ],
    });
    expect(r.mouvements.map((m) => m.valeurEur)).toEqual([200, 100, 300, 133.33]);
    expect(r.mouvements[2].pmpApres).toBeCloseTo(400 / 150, 12); // 2,667 €/kg
    expect([r.quantite, r.valeurEur]).toEqual([100, 266.67]);
    expect(r.pmp).toBeCloseTo(400 / 150, 12); // une sortie proposée aujourd'hui vaut qté × 2,667
    expect(r.aVerifier).toBe(false);
  });

  it("ouverture (report) puis mouvements reçus dans le désordre : triés par date", () => {
    const r = rejouerStock({
      ouvertureQte: 10,
      ouvertureEur: 50,
      mouvements: [sortie("s1", "2025-10-01", 5), entree("a1", "2025-09-01", 10, 70)],
    });
    expect(r.mouvements.map((m) => m.id)).toEqual(["a1", "s1"]);
    expect(r.mouvements[1].valeurEur).toBe(30); // 5 × 120 / 20
  });

  it("même jour : entrées avant sorties", () => {
    const r = rejouerStock({
      ouvertureQte: 0,
      ouvertureEur: 0,
      mouvements: [sortie("s1", "2025-10-01", 5), entree("a1", "2025-10-01", 10, 20)],
    });
    expect(r.mouvements.map((m) => m.id)).toEqual(["a1", "s1"]);
    expect(r.mouvements[1].anomalie).toBeNull();
    expect([r.quantite, r.valeurEur]).toEqual([5, 10]);
  });

  it("avoir ou coût sans quantité : change la valeur, pas la quantité", () => {
    const r = rejouerStock({
      ouvertureQte: 0,
      ouvertureEur: 0,
      mouvements: [
        entree("a1", "2025-09-01", 100, 200),
        entree("transport", "2025-09-02", null, 20),
        entree("avoir", "2025-09-03", null, -40),
      ],
    });
    expect([r.quantite, r.valeurEur, r.pmp]).toEqual([100, 180, 1.8]);
    const sansStock = rejouerStock({
      ouvertureQte: 0,
      ouvertureEur: 0,
      mouvements: [entree("c", "2025-09-01", null, 15)],
    });
    expect(sansStock.mouvements[0].anomalie).toBe("cout-sans-stock");
  });

  it("sortie qui vide le stock : toute la valeur restante (pas de centime orphelin) ; dépassement signalé", () => {
    const r = rejouerStock({
      ouvertureQte: 3,
      ouvertureEur: 10,
      mouvements: [sortie("s1", "2025-09-01", 1), sortie("s2", "2025-09-02", 2)],
    });
    expect(r.mouvements.map((m) => m.valeurEur)).toEqual([3.33, 6.67]);
    expect([r.quantite, r.valeurEur]).toEqual([0, 0]);
    const trop = rejouerStock({ ouvertureQte: 3, ouvertureEur: 10, mouvements: [sortie("s1", "2025-09-01", 4)] });
    expect(trop.mouvements[0].anomalie).toBe("depassement");
    expect(trop.aVerifier).toBe(true);
  });

  it("mouvement sans date : à la fin, à vérifier", () => {
    const r = rejouerStock({
      ouvertureQte: 0,
      ouvertureEur: 0,
      mouvements: [entree("a0", null, 10, 10), entree("a1", "2025-09-01", 10, 30)],
    });
    expect(r.mouvements.map((m) => m.id)).toEqual(["a1", "a0"]);
    expect(r.aVerifier).toBe(true);
  });

  it("modifier un achat passé change la valeur des sorties suivantes : recalculerSorties les liste", () => {
    const mouvements = [
      entree("a1", "2025-09-01", 100, 200),
      sortie("S-1", "2025-10-01", 50),
      entree("a2", "2025-11-01", 100, 300),
      sortie("S-2", "2025-12-01", 50),
    ];
    const enBase = { "S-1": 100, "S-2": 133.33 };
    expect(recalculerSorties(rejouerStock({ ouvertureQte: 0, ouvertureEur: 0, mouvements }), enBase)).toEqual([]);
    // L'achat a2 corrigé à 330 € : seule la sortie S-2 change (100 + 330) / 150 × 50.
    const corrige = mouvements.map((m) => (m.id === "a2" ? { ...m, montantEur: 330 } : m));
    expect(recalculerSorties(rejouerStock({ ouvertureQte: 0, ouvertureEur: 0, mouvements: corrige }), enBase)).toEqual([
      { id: "S-2", valeurEnBaseEur: 133.33, valeurRecalculeeEur: 143.33 },
    ]);
  });

  it("mouvements d'un Stock produit : achats mis en stock (produit + taxes), sorties regroupées par N° sortie", () => {
    const s: StockProduitCalc = { id: "spX", aVerifier: [] };
    const { mouvements } = mouvementsDuStock(s, {
      achats: [
        {
          id: "a1",
          date: "2025-09-01",
          type: "Intrants",
          destination: "Mis en stock",
          stockProduit: "spX",
          quantite: 10,
          montantProduitEur: 100,
          taxesEur: 5,
          aVerifier: [],
        },
        {
          id: "a2",
          date: "2025-09-01",
          type: "Intrants",
          destination: "Usage immédiat",
          stockProduit: "spX",
          quantite: 10,
          montantTotal: 100,
          aVerifier: [],
        },
        {
          id: "r1",
          date: "2025-07-01",
          type: "Report stock",
          stockProduit: "spX",
          quantite: 1,
          montantTotal: 9,
          aVerifier: [],
        },
      ],
      usages: [
        { id: "u1", date: "2025-10-01", stockProduit: "spX", numeroSortie: "S-2026-0001", quantite: 2, aVerifier: [] },
        { id: "u2", date: "2025-10-01", stockProduit: "spX", numeroSortie: "S-2026-0001", quantite: 3, aVerifier: [] },
      ],
    });
    expect(mouvements).toEqual([
      { id: "a1", sens: "entree", date: "2025-09-01", quantite: 10, montantEur: 105, aVerifier: false },
      { id: "S-2026-0001", sens: "sortie", date: "2025-10-01", quantite: 5, montantEur: null, aVerifier: false },
    ]);
  });
});
