import { describe, expect, it } from "vitest";
import type { AchatCalc } from "./achats";
import { ACHATS_2425 } from "./achats.donnees-2425";
import type { AchatStockCalc, StockProduitCalc, UsageStockCalc } from "./stock";
import { USAGES_PAR_ACHAT_2425 } from "./usages.donnees-2425";
import {
  afficherMontantUsage,
  bandeauErreursUsage,
  construireUsages,
  culturesUsage,
  erreursUsage,
  listerUsages,
  messageQuantite,
  ONGLET_PAR_DEFAUT,
  ongletsUsages,
  prochainNumeroSortie,
  produitsEnStock,
  repartirSortie,
  simulerSortie,
  suggestionsRecherche,
  sortiePourFormulaire,
  TOUS,
  usagesDeLaSortie,
  type SyntheseUsageCalc,
  type UsageCalc,
} from "./usages";

const esp = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
const r2 = (x: number | null) =>
  x === null ? null : Math.round(x * 100) / 100;
const textes = (cs: { valeur: number | null; aVerifier: boolean }[]) =>
  cs.map((c) => esp(afficherMontantUsage(c).texte));

// ---------- Base de travail, campagne 2024 / 2025 (lecture seule, 10/12/2026) ----------

/** Synthèse 2024 / 2025 : culture, ordre, se livre, surface PAC, totaux intrants / prestations / frais généraux. */
const SYNTHESE: SyntheseUsageCalc[] = (
  [
    ["Jachère", 99, false, 5.18, 161.29, 137.5, 1583.72],
    ["Colza", 4, true, 14.87, 15644.79, 6245.85, 4546.4],
    ["Maïs", 5, true, 6.68, 5991.2, 3292.16, 2042.38],
    ["Orge d'hiver", 2, true, 15.670000000000002, 11569.33, 6060.33, 4790.97],
    ["Blé", 1, true, 21.58, 17261.87, 8385.06, 6597.92],
  ] as const
).map(([nom, ordre, seLivre, ha, ti, tp, tf]) => ({
  id: `s${nom}`,
  nomCulture: nom,
  couleur: "#123456",
  ordre,
  seLivre,
  surfacePacHa: ha,
  totalIntrants: ti,
  totalPrestations: tp,
  totalFraisGeneraux: tf,
  aVerifier: [],
}));

const ACHATS: AchatCalc[] = ACHATS_2425.map(
  ([cle, libelle, date, type, famille, montant]) => ({
    id: `rec${cle}`,
    cleFacture: cle,
    libelle,
    date: date ?? undefined,
    type,
    famille,
    montantTotal: montant,
    aVerifier: [],
  }),
);

let n = 0;
const USAGES: UsageCalc[] = USAGES_PAR_ACHAT_2425.flatMap(
  ([cle, sorte, famille, parts]) =>
    parts.map(([culture, montant, autreFamille]) => ({
      id: `u${++n}`,
      numero: n,
      achat: `rec${cle}`,
      synthese: `s${culture}`,
      sorte,
      famille: autreFamille ?? famille,
      montantEur: montant,
      aVerifier: [],
    })),
);

describe("écran Usages 2024 / 2025 (base de travail)", () => {
  const ecran = construireUsages({
    usages: USAGES,
    synthese: SYNTHESE,
    achats: ACHATS,
    nomCampagne: "2024 / 2025",
  });
  const ligne = (cle: string) =>
    ecran.lignes.find((l) => l.achatId === `rec${cle}`)!;

  it("455 usages → 152 lignes (une par achat), colonnes dans l'ordre des cultures", () => {
    expect(USAGES).toHaveLength(455);
    expect(ecran.lignes).toHaveLength(152);
    expect(ecran.cultures.map((c) => c.nom)).toEqual([
      "Blé",
      "Orge d'hiver",
      "Colza",
      "Maïs",
      "Jachère",
    ]);
    expect(ecran.cultures.at(-1)!.jachere).toBe(true);
    expect(ecran.lignes.every((l) => l.origine === "achat")).toBe(true);
    const textes = ecran.lignes.map((l) => l.origineTexte);
    expect(textes.filter((t) => t === "Saisi avec l’achat")).toHaveLength(133);
    expect(textes.filter((t) => t === "Report de stock 23/24")).toHaveLength(19);
    expect(ecran.lignes.filter((l) => l.aVerifier)).toEqual([]);
    expect(ecran.usagesHorsCampagne).toEqual([]);
  });

  it("totaux par catégorie et par culture = Synthèse (après la correction des centimes du 10/12)", () => {
    const cat = (cle: string) => ecran.categories.find((c) => c.cle === cle)!;
    expect(textes(cat("Intrants").parCulture)).toEqual([
      "17 261,87",
      "11 569,33",
      "15 644,79",
      "5 991,20",
      "161,29",
    ]);
    expect(r2(cat("Intrants").totalEur.valeur)).toBe(50628.48);
    expect(textes(cat("Travaux agricoles").parCulture)).toEqual([
      "8 385,06",
      "6 060,33",
      "6 245,85",
      "3 292,16",
      "137,50",
    ]);
    expect(r2(cat("Travaux agricoles").totalEur.valeur)).toBe(24120.9); // hors Bonus TSA (1 518,45, sans usage)
    expect(textes(cat("Frais généraux").parCulture)).toEqual([
      "6 597,92",
      "4 790,97",
      "4 546,40",
      "2 042,38",
      "1 583,72",
    ]);
    expect(r2(cat("Frais généraux").totalEur.valeur)).toBe(19561.39);
    expect(r2(ecran.tous.totalEur.valeur)).toBe(94310.77);
    expect(ecran.ecartsSynthese).toEqual([]);
  });

  it("onglets de la maquette : compte et total ; Intrants par défaut", () => {
    expect(
      ongletsUsages(ecran).map((o) => [o.libelle, esp(o.sousTitre)]),
    ).toEqual([
      ["Tous les usages", "152 usages · 94 310,77 €"],
      ["Intrants", "78 usages · 50 628,48 €"],
      ["Travaux agricoles", "16 usages · 24 120,90 €"],
      ["Frais généraux", "58 usages · 19 561,39 €"],
    ]);
    expect(ONGLET_PAR_DEFAUT).toBe("Intrants");
  });

  it("lignes comme la maquette : Agave 60 l (deux familles, Maïs = 69,30 + 18,17), centimes corrigés", () => {
    const agave = ligne("2425-044");
    expect(agave.libelle.valeur).toBe("Agave 60 l");
    expect(agave.dateFr.valeur).toBe("30/09/2024");
    expect(textes(agave.parCulture)).toEqual([
      "58,68",
      "42,61",
      "40,44",
      "87,47",
      "—",
    ]);
    expect(agave.famille.aVerifier).toBe(true); // Désherbants + Glyphosate : la colonne Famille n'est pas affichée
    expect(agave.aVerifier).toBe(false);
    expect(textes(ligne("2425-096").parCulture)).toEqual([
      "405,57",
      "266,14",
      "81,79",
      "—",
      "—",
    ]);
    expect(esp(afficherMontantUsage(ligne("2425-167").totalEur).texte)).toBe(
      "473,30",
    );
  });

  it("actions : achat → « Modifier l’achat » seul, sans Supprimer ; report de stock → ni modifier ni supprimer", () => {
    const tsp = ligne("2425-032");
    expect(tsp.action).toEqual({
      modifier: "achat",
      libelleModifier: "Modifier l’achat",
      supprimer: false,
      messageSuppression: "",
    });
    expect(tsp.cleAchat).toBe("2425-032");
    const report = ligne("2425-015"); // Avadex 480 2 litres, report 23/24
    expect(report.action.modifier).toBeNull();
    expect(report.action.supprimer).toBe(false);
  });

  it("liste : onglet, recherche sans accents, tri, ligne « Total par culture » des lignes affichées", () => {
    const fg = listerUsages(ecran, { onglet: "Frais généraux" });
    expect(fg.titre).toBe("Frais généraux");
    expect(fg.nombre).toBe("58 usages");
    expect(r2(fg.totalEur.valeur)).toBe(19561.39);
    const msa = listerUsages(ecran, { onglet: TOUS, recherche: "msa" });
    expect(msa.lignes.every((l) => /msa/i.test(l.libelle.valeur!))).toBe(true);
    expect(r2(msa.totalEur.valeur)).toBe(
      r2(msa.lignes.reduce((a, l) => a + (l.totalEur.valeur ?? 0), 0)),
    );
    expect(
      listerUsages(ecran, { onglet: TOUS, recherche: "FEVRE" }).lignes.map(
        (l) => l.libelle.valeur,
      ),
    ).toEqual(["Orfèvre ( 20 l -10 l)=10 l", "Orfèvre 4,5 l"]);
    const dates = listerUsages(ecran, {
      onglet: TOUS,
      tri: "date-asc",
    }).lignes.map((l) => l.date.valeur);
    const avec = dates.filter((d) => d !== null) as string[];
    expect([...avec].sort()).toEqual(avec);
    expect(dates.slice(avec.length).every((d) => d === null)).toBe(true); // sans date à la fin
    const parMontant = listerUsages(ecran, {
      onglet: "Intrants",
      tri: "montant-desc",
    }).lignes;
    expect(parMontant[0].libelle.valeur).toBe(
      "Urée 46 12750+4250-3320+3000=16680 kgs",
    );
    const parSorte = listerUsages(ecran, {
      onglet: TOUS,
      tri: "sorte",
    }).lignes.map((l) => l.sorte);
    expect(parSorte[0]).toBe("Frais généraux");
    expect(parSorte.at(-1)).toBe("Travaux agricoles");
    expect(listerUsages(ecran, { onglet: TOUS, recherche: "zzz" }).nombre).toBe(
      "aucun usage",
    );
  });
});

// ---------- Cas de la maquette (sorties de stock fictives) et données imparfaites ----------

const SYN2: SyntheseUsageCalc[] = [
  {
    id: "sB",
    nomCulture: "Blé",
    ordre: 1,
    seLivre: true,
    surfacePacHa: 21.58,
    aVerifier: [],
  },
  {
    id: "sO",
    nomCulture: "Orge d'hiver",
    ordre: 2,
    seLivre: true,
    surfacePacHa: 15.67,
    aVerifier: [],
  },
  {
    id: "sC",
    nomCulture: "Colza",
    ordre: 4,
    seLivre: true,
    surfacePacHa: 14.87,
    aVerifier: [],
  },
  {
    id: "sM",
    nomCulture: "Maïs",
    ordre: 5,
    seLivre: true,
    surfacePacHa: 6.68,
    aVerifier: [],
  },
  {
    id: "sJ",
    nomCulture: "Jachère",
    ordre: 99,
    seLivre: false,
    surfacePacHa: 5.18,
    aVerifier: [],
  },
];
const CULTURES = culturesUsage(SYN2);

describe("écran Usages : sorties de stock et données imparfaites", () => {
  const stocks: StockProduitCalc[] = [
    {
      id: "spAvadex",
      nomProduit: "Avadex 480",
      unite: "l",
      famille: "Désherbants",
      aVerifier: [],
    },
    {
      id: "spUree",
      nomProduit: "Urée 46",
      unite: "kg",
      famille: "Engrais",
      aVerifier: [],
    },
  ];
  const sortie = (
    id: string,
    num: string,
    sp: string,
    syn: string,
    q: number,
    m: number,
    date = "2024-10-15",
  ) =>
    ({
      id,
      numeroSortie: num,
      stockProduit: sp,
      synthese: syn,
      quantite: q,
      montantEur: m,
      date,
      sorte: "Intrants",
      famille: "Désherbants",
      aVerifier: [],
    }) as UsageCalc;

  it("une ligne par N° sortie : libellé de la maquette, origine, actions", () => {
    const e = construireUsages({
      usages: [
        sortie("u1", "S-2025-0001", "spAvadex", "sO", 3, 65.46),
        sortie("u2", "S-2025-0002", "spUree", "sB", 600, 272.4, "2025-03-05"),
        sortie("u3", "S-2025-0002", "spUree", "sO", 400, 181.6, "2025-03-05"),
      ],
      synthese: SYN2,
      stocks,
    });
    expect(
      e.lignes.map((l) => [
        l.dateFr.valeur,
        esp(l.libelle.valeur!),
        l.origineTexte,
      ]),
    ).toEqual([
      ["05/03/2025", "Urée 46 — 1 000 kg sortis du stock", "Sortie de stock"],
      ["15/10/2024", "Avadex 480 — 3 l sortis du stock", "Sortie de stock"],
    ]);
    expect(textes(e.lignes[0].parCulture)).toEqual([
      "272,40",
      "181,60",
      "—",
      "—",
      "—",
    ]);
    expect(e.lignes[0].action).toMatchObject({
      modifier: "usage",
      supprimer: true,
      messageSuppression: "Supprimer cet usage ? Le produit retourne en stock.",
    });
    expect(e.lignes[0].numeroSortie).toBe("S-2025-0002");
    expect(r2(e.categories[0].totalEur.valeur)).toBe(519.46);
  });

  it("base modifiée à la main : sans origine, sorte vide, montant à vérifier, usage hors campagne", () => {
    const e = construireUsages({
      usages: [
        {
          id: "x1",
          synthese: "sB",
          sorte: "Intrants",
          montantEur: 10,
          aVerifier: [],
        },
        {
          id: "x2",
          achat: "recInconnu",
          synthese: "sB",
          montantEur: 5,
          aVerifier: [],
        },
        {
          id: "x3",
          achat: "recA",
          synthese: "sC",
          sorte: "Frais généraux",
          aVerifier: [{ cle: "montantEur" }],
        },
        {
          id: "x4",
          achat: "recA",
          synthese: "sAutreCampagne",
          sorte: "Frais généraux",
          montantEur: 1,
          aVerifier: [],
        },
      ],
      synthese: SYN2,
      achats: [
        {
          id: "recA",
          libelle: "Orange",
          date: "2025-01-15",
          type: "Frais généraux",
          aVerifier: [],
        },
      ],
    });
    expect(e.usagesHorsCampagne).toEqual(["x4"]);
    const x1 = e.lignes.find((l) => l.usages.includes("x1"))!;
    expect([
      x1.origineTexte,
      x1.libelle.aVerifier,
      x1.aVerifier,
      x1.action.modifier,
    ]).toEqual(["à vérifier", true, true, null]);
    const x2 = e.lignes.find((l) => l.usages.includes("x2"))!;
    expect([x2.sorte, x2.libelle.aVerifier, x2.date.aVerifier]).toEqual([
      "à vérifier",
      true,
      true,
    ]);
    expect(e.categories.map((c) => c.cle)).toEqual([
      "Intrants",
      "Travaux agricoles",
      "Frais généraux",
      "à vérifier",
    ]);
    const fg = e.categories.find((c) => c.cle === "Frais généraux")!;
    expect(textes(fg.parCulture)).toEqual(["—", "—", "à vérifier", "—", "—"]);
    expect(fg.totalEur.aVerifier).toBe(true);
    expect(ongletsUsages(e).at(-1)!.libelle).toBe("À vérifier");
  });

  it("une culture sans surface mais avec des usages reste une colonne ; contrôle Synthèse en écart", () => {
    const e = construireUsages({
      usages: [
        {
          id: "y",
          achat: "recA",
          synthese: "sL",
          sorte: "Intrants",
          montantEur: 7,
          aVerifier: [],
        },
      ],
      synthese: [
        ...SYN2,
        {
          id: "sL",
          nomCulture: "Luzerne",
          ordre: 8,
          surfacePacHa: 0,
          totalIntrants: 8,
          aVerifier: [],
        },
      ],
      achats: [{ id: "recA", libelle: "x", aVerifier: [] }],
    });
    expect(e.cultures.map((c) => c.nom)).toContain("Luzerne");
    expect(e.ecartsSynthese).toEqual([
      {
        syntheseId: "sL",
        culture: "Luzerne",
        sorte: "Intrants",
        usagesEur: 7,
        syntheseEur: 8,
      },
    ]);
  });
});

// ---------- Formulaire Nouvel / Modifier usage ----------

describe("Nouvel usage : produit en stock et valeur au PMP glissant", () => {
  // Exemple de Nardis (decisions.md 10/12) : 100 kg pour 200 € ; sortie 50 kg ; achat 100 kg pour 300 € ; sortie 50 kg.
  const stock: StockProduitCalc = {
    id: "sp",
    produit: "pUree",
    nomProduit: "Urée 46",
    famille: "Engrais",
    unite: "kg",
    ouvertureQte: 0,
    ouvertureEur: 0,
    aVerifier: [],
  };
  const achats: AchatStockCalc[] = [
    {
      id: "a1",
      date: "2024-09-01",
      type: "Intrants",
      destination: "Mis en stock",
      stockProduit: "sp",
      quantite: 100,
      montantTotal: 200,
      aVerifier: [],
    },
    {
      id: "a2",
      date: "2024-11-01",
      type: "Intrants",
      destination: "Mis en stock",
      stockProduit: "sp",
      quantite: 100,
      montantTotal: 300,
      aVerifier: [],
    },
  ];
  const s1: UsageStockCalc[] = [
    {
      id: "u1",
      date: "2024-10-01",
      stockProduit: "sp",
      numeroSortie: "S-2025-0001",
      quantite: 30,
      montantEur: 60,
      aVerifier: [],
    },
    {
      id: "u2",
      date: "2024-10-01",
      stockProduit: "sp",
      numeroSortie: "S-2025-0001",
      quantite: 20,
      montantEur: 40,
      aVerifier: [],
    },
  ];

  it("liste des produits en stock : disponible, recherche sur le nom ou la famille", () => {
    const l = produitsEnStock({ stocks: [stock], achats, usages: s1 });
    expect(l.map((p) => [p.nom, esp(p.texteDisponible), r2(p.pmp)])).toEqual([
      ["Urée 46", "150 kg en stock", 2.67],
    ]);
    expect(
      produitsEnStock({ stocks: [stock], achats, usages: s1 }, "engrais"),
    ).toHaveLength(1);
    expect(
      produitsEnStock({ stocks: [stock], achats, usages: s1 }, "uree"),
    ).toHaveLength(1);
    expect(
      produitsEnStock({ stocks: [stock], achats, usages: s1 }, "glypho"),
    ).toHaveLength(0);
  });

  it("sortie d'aujourd'hui : 50 kg × 2,67 = 133,33 € ; au-delà de 150 kg refusé", () => {
    const sim = simulerSortie({
      stock,
      achats,
      usages: s1,
      date: "2024-12-01",
      quantite: 50,
    });
    expect([
      sim.disponibleQte,
      r2(sim.pmp),
      sim.valeurEur,
      sim.erreurQuantite,
    ]).toEqual([150, 2.67, 133.33, null]);
    expect(
      simulerSortie({
        stock,
        achats,
        usages: s1,
        date: "2024-12-01",
        quantite: 151,
      }).erreurQuantite,
    ).toBe("superieure");
    expect(
      simulerSortie({
        stock,
        achats,
        usages: s1,
        date: "2024-12-01",
        quantite: 0,
      }).erreurQuantite,
    ).toBe("vide");
    expect(esp(messageQuantite("superieure", 150, "kg")!)).toBe(
      "Il n’y a que 150 kg en stock.",
    );
    expect(messageQuantite("vide", 150, "kg")).toBe(
      "La quantité ne peut pas être vide ou à 0.",
    );
    // Toute la quantité : toute la valeur restante (pas de centime orphelin).
    expect(
      simulerSortie({
        stock,
        achats,
        usages: s1,
        date: "2024-12-01",
        quantite: 150,
      }).valeurEur,
    ).toBe(400);
  });

  it("sortie datée dans le passé : PMP du moment, disponible à cette date, sorties suivantes recalculées", () => {
    // Avant l'achat du 01/11 : 50 kg à 2 €/kg ; la sortie du 01/10 (50 kg) passe après celle-ci le même jour.
    const sim = simulerSortie({
      stock,
      achats,
      usages: s1,
      date: "2024-10-01",
      quantite: 20,
    });
    expect([sim.disponibleQte, sim.pmp, sim.valeurEur]).toEqual([50, 2, 40]);
    const tard: UsageStockCalc[] = [
      {
        id: "u3",
        date: "2024-12-01",
        stockProduit: "sp",
        numeroSortie: "S-2025-0002",
        quantite: 50,
        montantEur: 133.33,
        aVerifier: [],
      },
    ];
    const sim2 = simulerSortie({
      stock,
      achats,
      usages: [...s1, ...tard],
      date: "2024-11-15",
      quantite: 50,
    });
    expect([sim2.disponibleQte, sim2.valeurEur]).toEqual([100, 133.33]); // 150 en stock, mais 50 kg sortent le 01/12
    expect(sim2.sortiesRecalculees).toEqual([]); // même PMP : rien ne change
    const sim3 = simulerSortie({
      stock,
      achats,
      usages: [...s1, ...tard],
      date: "2024-10-15",
      quantite: 10,
    });
    expect(sim3.valeurEur).toBe(20);
    expect(sim3.sortiesRecalculees).toEqual([
      {
        id: "S-2025-0002",
        valeurEnBaseEur: 133.33,
        valeurRecalculeeEur: 135.71,
      },
    ]);
  });

  it("Modifier l'usage : la sortie modifiée retourne au disponible", () => {
    const sim = simulerSortie({
      stock,
      achats,
      usages: s1,
      date: "2024-10-01",
      quantite: 50,
      remplace: "S-2025-0001",
    });
    expect([sim.disponibleQte, sim.valeurEur, sim.erreurQuantite]).toEqual([
      100,
      100,
      null,
    ]);
  });
});

describe("Nouvel usage : usage par culture", () => {
  const base = {
    quantite: 3,
    valeurEur: 65.46,
    unite: "l",
    cultures: CULTURES,
  };

  it("aucune culture cochée : « Cochez au moins une culture »", () => {
    const r = repartirSortie({
      ...base,
      mode: "pct",
      cochees: [],
      saisies: {},
    });
    expect([r.erreur, r.message, r.montantAffecteEur]).toEqual([
      "aucune-culture",
      "Cochez au moins une culture",
      0,
    ]);
    expect(
      repartirSortie({
        ...base,
        quantite: null,
        valeurEur: null,
        mode: "pct",
        cochees: [],
        saisies: {},
      }).message,
    ).toBe("Indiquez la quantité sortie");
  });

  it("% entiers proposés au prorata des surfaces des cultures cochées (maquette), dernière = reste", () => {
    const r = repartirSortie({
      ...base,
      mode: "pct",
      cochees: ["sB", "sO", "sJ"],
      saisies: {},
    });
    // 21,58 / 15,67 / 5,18 sur 42,43 ha → 51 % / 37 % / 12 %.
    expect(
      r.parts
        .filter((p) => p.cochee)
        .map((p) => [p.proposee, p.quantite, p.montantEur]),
    ).toEqual([
      [51, 1.53, 33.38],
      [37, 1.11, 24.22],
      [12, 0.36, 7.86],
    ]);
    expect([r.erreur, r.message, r.montantAffecteEur, r.totalQte]).toEqual([
      null,
      "✓ Tout est réparti",
      65.46,
      3,
    ]);
    expect(r.parts.find((p) => p.syntheseId === "sC")).toMatchObject({
      cochee: false,
      quantite: 0,
      montantEur: 0,
    });
  });

  it("en unité du produit : quantités proposées ; saisie à la main → les autres passent à 0", () => {
    const r = repartirSortie({
      ...base,
      mode: "qte",
      cochees: ["sB", "sO"],
      saisies: {},
    });
    expect(r.parts.filter((p) => p.cochee).map((p) => p.proposee)).toEqual([
      1.74, 1.26,
    ]); // 58 % / 42 %
    const s = repartirSortie({
      ...base,
      mode: "qte",
      cochees: ["sB", "sO"],
      saisies: { sO: 3 },
    });
    expect(
      s.parts
        .filter((p) => p.cochee)
        .map((p) => [p.quantite, p.montantEur, p.mode]),
    ).toEqual([
      [0, 0, "Prorata surfaces"],
      [3, 65.46, "Saisi"],
    ]);
    expect(s.erreur).toBeNull();
    const t = repartirSortie({
      ...base,
      mode: "qte",
      cochees: ["sB", "sO"],
      saisies: { sO: 2 },
    });
    expect([t.erreur, esp(t.message), t.montantAffecteEur]).toEqual([
      "reste",
      "Total : 2 l au lieu de 3 l",
      43.64,
    ]);
  });

  it("% tapés : total ≠ 100 → erreur ; = 100 → montants au centime, Σ = valeur", () => {
    const r = repartirSortie({
      ...base,
      mode: "pct",
      cochees: ["sB", "sO"],
      saisies: { sB: 60 },
    });
    expect([r.erreur, r.message]).toEqual([
      "reste",
      "Total : 60 % au lieu de 100 %",
    ]);
    const ok = repartirSortie({
      ...base,
      quantite: 1,
      valeurEur: 10,
      mode: "pct",
      cochees: ["sB", "sO", "sC"],
      saisies: { sB: 33.3, sO: 33.3, sC: 33.4 },
    });
    expect(
      ok.parts.filter((p) => p.cochee).map((p) => [p.quantite, p.montantEur]),
    ).toEqual([
      [0.333, 3.33],
      [0.333, 3.33],
      [0.334, 3.34],
    ]);
    expect(ok.montantAffecteEur).toBe(10);
    const neg = repartirSortie({
      ...base,
      mode: "qte",
      cochees: ["sB", "sO"],
      saisies: { sB: 4, sO: -1 },
    });
    expect(neg.erreur).toBe("negatif");
  });

  it("surfaces vides : tout sur la dernière culture cochée", () => {
    const r = repartirSortie({
      ...base,
      mode: "pct",
      cultures: [
        { syntheseId: "a", surfaceHa: null },
        { syntheseId: "b", surfaceHa: null },
      ],
      cochees: ["a", "b"],
      saisies: {},
    });
    expect(r.parts.map((p) => p.proposee)).toEqual([0, 100]);
  });

  it("erreurs au clic sur Enregistrer, bandeau, usages à écrire, N° de sortie", () => {
    const rep = repartirSortie({
      ...base,
      mode: "pct",
      cochees: [],
      saisies: {},
    });
    const e = erreursUsage({
      date: "",
      stockProduitId: null,
      quantite: 3,
      erreurQuantite: null,
      repartition: rep,
    });
    expect(e).toEqual(["date", "produit", "repartition"]);
    expect(bandeauErreursUsage(e)).toBe(
      "3 erreurs : corrigez les cases en rouge (la répartition par culture ne tombe pas juste).",
    );
    expect(
      erreursUsage({
        date: "2025-01-01",
        stockProduitId: "sp",
        quantite: 9,
        erreurQuantite: "superieure",
        repartition: rep,
      }),
    ).toEqual(["quantite", "repartition"]);
    const ok = repartirSortie({
      ...base,
      mode: "pct",
      cochees: ["sO"],
      saisies: {},
    });
    expect(
      erreursUsage({
        date: "2025-01-01",
        stockProduitId: "sp",
        quantite: 3,
        erreurQuantite: null,
        repartition: ok,
      }),
    ).toEqual([]);
    expect(bandeauErreursUsage([])).toBeNull();
    expect(
      usagesDeLaSortie({
        numeroSortie: "S-2025-0003",
        date: "2025-01-01",
        stockProduitId: "sp",
        famille: "Désherbants",
        repartition: ok,
      }),
    ).toEqual([
      {
        synthese: "sO",
        sorte: "Intrants",
        famille: "Désherbants",
        stockProduit: "sp",
        numeroSortie: "S-2025-0003",
        date: "2025-01-01",
        quantite: 3,
        montantEur: 65.46,
        mode: "Prorata surfaces",
      },
    ]);
    expect(
      usagesDeLaSortie({
        numeroSortie: "x",
        date: "",
        stockProduitId: "sp",
        famille: null,
        repartition: rep,
      }),
    ).toBeNull();
    expect(
      prochainNumeroSortie(2025, [
        { numeroSortie: "S-2025-0002" },
        { numeroSortie: "S-2024-0009" },
        {},
      ]),
    ).toBe("S-2025-0003");
    expect(prochainNumeroSortie(2027, [])).toBe("S-2027-0001");
  });

  it("Modifier l'usage : prorata reconnu → % proposés ; parts saisies → reprises en quantités", () => {
    const u = (id: string, syn: string, q: number, m: number): UsageCalc => ({
      id,
      numeroSortie: "S-2025-0001",
      stockProduit: "sp",
      synthese: syn,
      quantite: q,
      montantEur: m,
      date: "2024-10-15",
      aVerifier: [],
    });
    const p = sortiePourFormulaire(
      "S-2025-0001",
      [u("1", "sB", 1.74, 37.97), u("2", "sO", 1.26, 27.49)],
      CULTURES,
    )!;
    expect([
      p.mode,
      p.saisies,
      p.cochees,
      p.quantite,
      p.date,
      p.stockProduitId,
      p.aVerifier,
    ]).toEqual(["pct", {}, ["sB", "sO"], 3, "2024-10-15", "sp", false]);
    const m = sortiePourFormulaire(
      "S-2025-0001",
      [u("1", "sO", 3, 65.46)],
      CULTURES,
    )!;
    expect([m.mode, m.cochees]).toEqual(["pct", ["sO"]]);
    const s = sortiePourFormulaire(
      "S-2025-0001",
      [u("1", "sB", 2, 43.64), u("2", "sO", 1, 21.82), u("3", "sX", 1, 1)],
      CULTURES,
    )!;
    expect([s.mode, s.saisies, s.usagesHorsCampagne, s.aVerifier]).toEqual([
      "qte",
      { sB: 2, sO: 1 },
      ["3"],
      true,
    ]);
    expect(sortiePourFormulaire("S-9", [], CULTURES)).toBeNull();
  });
});

describe("origine des usages d'un report de stock", () => {
  it("affiche la campagne d'où vient le stock", async () => {
    const { campagnePrecedenteCourte } = await import("./stock");
    const { origineReport } = await import("./usages");
    expect(campagnePrecedenteCourte("2024 / 2025")).toBe("23/24");
    expect(campagnePrecedenteCourte("2000 / 2001")).toBe("99/00");
    expect(origineReport("2024 / 2025")).toBe("Report de stock 23/24");
    expect(origineReport(undefined)).toBe("Report de stock");
    expect(origineReport("à vérifier")).toBe("Report de stock");
  });
});

describe("suggestionsRecherche (champ Rechercher de l'écran Usages)", () => {
  const ligne = (lib: string | null, aVerifier = false) =>
    ({ libelle: { valeur: lib, aVerifier } }) as unknown as Parameters<typeof suggestionsRecherche>[0][number];
  const lignes = [
    ...["Urée 46", "Urée 46", "Urée 46", "Ultimate", "Ultimate", "Ulysse", "Uranus", "Sulfonitrate urée"].map((l) => ligne(l)),
    ligne("Uzzz", true),
    ligne(null),
  ];

  it("vide → rien", () => expect(suggestionsRecherche(lignes, "  ")).toEqual([]));
  it("les 3 plus fréquents qui commencent par le texte (début ou mot), rendus de A à Z", () => {
    // Urée 46 (3), Ultimate (2), puis à égalité (1) : Sulfonitrate urée, Ulysse, Uranus → ordre alphabétique.
    expect(suggestionsRecherche(lignes, "u")).toEqual(["Sulfonitrate urée", "Ultimate", "Urée 46"]);
    expect(suggestionsRecherche(lignes, "UREE")).toEqual(["Sulfonitrate urée", "Urée 46"]);
  });
  it("libellé « à vérifier » jamais proposé ; recherche égale à un libellé → rien", () => {
    expect(suggestionsRecherche(lignes, "uz")).toEqual([]);
    expect(suggestionsRecherche(lignes, "urée 46")).toEqual([]);
  });
});
