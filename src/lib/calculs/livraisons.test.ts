import { describe, expect, it } from "vitest";
import {
  afficherNombre,
  champsDuFormulaire,
  construireLivraisons,
  detailLivraison,
  lireNombreFr,
  optionsChamp,
  poidsCalibrePropose,
  poidsNetPropose,
  preremplir,
  recalculerSaisie,
  type AssolementCalc,
  type CultureCalc,
  type LivraisonCalc,
  type OngletCulture,
} from "./livraisons";

const esp = (s: string) => s.replace(/[  ]/g, " ");

// ---------- Référentiel (base de travail, 2024 / 2025) ----------

const CULTURES: CultureCalc[] = [
  { id: "cSoja", nom: "Soja", ordre: 7, seLivre: true, mesuresDeLivraison: [], aVerifier: [] },
  { id: "cColza", nom: "Colza", ordre: 4, couleur: "#CA8A04", seLivre: true, mesuresDeLivraison: ["Poids spécifique", "Grêle"], aVerifier: [] },
  { id: "cMais", nom: "Maïs", ordre: 5, couleur: "#A21CAF", seLivre: true, mesuresDeLivraison: [], aVerifier: [] },
  { id: "cJach", nom: "Jachère", ordre: 99, seLivre: false, mesuresDeLivraison: [], aVerifier: [] },
  {
    id: "cBle", nom: "Blé", ordre: 1, couleur: "#C2410C", seLivre: true,
    mesuresDeLivraison: ["Poids spécifique", "Protéines", "Germés", "Variété", "Ergot"], aVerifier: [],
  },
  {
    id: "cOrge", nom: "Orge d'hiver", ordre: 2, couleur: "#2563EB", seLivre: true,
    mesuresDeLivraison: ["Poids spécifique", "Protéines", "Calibrage", "Poids calibré", "Orgettes", "Grêle"], aVerifier: [],
  },
];
const CULTURE_PAR_NOM = Object.fromEntries(CULTURES.map((c) => [c.nom, c.id]));

/** Assolement 2024 / 2025 lu dans Airtable (clé, surface). */
const ASSOLEMENT_2425: [string, string, number][] = [
  ["Combe Martin", "Blé", 21],
  ["Combe Martin 0,58", "Blé", 0.58],
  ["Pommier", "Orge d'hiver", 6.58],
  ["Faulot", "Orge d'hiver", 4.36],
  ["Quatre Vingt", "Orge d'hiver", 3.64],
  ["Puisot", "Orge d'hiver", 1.09],
  ["Cerisier", "Colza", 7.4],
  ["Montant", "Colza", 3.96],
  ["Courrières 2,09", "Colza", 2.09],
  ["Voissière", "Colza", 1.42],
  ["Courrières 5,74", "Maïs", 5.74],
  ["Charme St Foin", "Maïs", 0.94],
  ["Verfontaine", "Jachère", 3.29],
  ["Village", "Jachère", 1.33],
  ["Perrode", "Jachère", 0.56],
];
const ASSOLEMENT: AssolementCalc[] = ASSOLEMENT_2425.map(([champ, culture, ha]) => ({
  id: `${champ}-${culture}`,
  culture: CULTURE_PAR_NOM[culture],
  surfaceHa: ha,
  nomChamp: champ,
  aVerifier: [],
}));

/**
 * Les 17 bons de livraison 2024 / 2025 lus dans la base de travail (lecture seule, 10/12/2026) :
 * N° BL, date, culture, champ (null = sans champ), brut, impuretés, net.
 */
const BONS_2425: [string, string, string, string | null, number, number, number][] = [
  ["1041436890", "2025-07-03", "Blé", "Combe Martin", 22960, 1, 22730],
  ["1041432800", "2025-06-25", "Orge d'hiver", null, 21500, 1.5, 21178],
  ["1041432820", "2025-06-25", "Orge d'hiver", "Pommier", 13460, 1.5, 13258],
  ["1041432850", "2025-06-25", "Orge d'hiver", "Pommier", 24480, 1.5, 24113],
  ["1041432890", "2025-06-25", "Orge d'hiver", "Faulot", 25860, 1.5, 25472],
  ["1041432900", "2025-06-25", "Orge d'hiver", "Faulot", 1760, 1.5, 1734],
  ["1041434220", "2025-06-29", "Colza", null, 6820, 2, 6684],
  ["1041434760", "2025-07-01", "Colza", null, 13060, 1.6, 12851],
  ["1041434640", "2025-07-03", "Blé", "Combe Martin", 24840, 1, 24592],
  ["1041434660", "2025-07-03", "Blé", "Combe Martin", 17920, 1, 17741],
  ["1041436350", "2025-07-03", "Colza", "Voissière", 5500, 1.2, 5434],
  ["1041436460", "2025-07-03", "Colza", "Cerisier", 20000, 2.2, 19560],
  ["1041436500", "2025-07-03", "Colza", "Cerisier", 11580, 1.9, 11360],
  ["1041436710", "2025-07-03", "Blé", "Combe Martin", 27420, 1, 27146],
  ["1041436740", "2025-07-03", "Blé", "Combe Martin", 18360, 1, 18176],
  ["1041436780", "2025-07-03", "Blé", "Combe Martin", 25820, 1, 25562],
  ["1041436840", "2025-07-03", "Blé", "Combe Martin", 17580, 1, 17404],
];
const LIVRAISONS: LivraisonCalc[] = BONS_2425.map(([bl, date, culture, champ, brut, imp, net]) => ({
  id: `L${bl}`,
  cultureId: CULTURE_PAR_NOM[culture],
  numeroBl: bl,
  date,
  assolement: champ ? `${champ}-${culture}` : undefined,
  poidsBrutKg: brut,
  impuretesPct: imp,
  poidsNetKg: net,
  aVerifier: [],
}));

/** Synthèse 2024 / 2025 dans Airtable : Tonnage livré (t), Surface PAC (ha), Rendement (t/ha). */
const SYNTHESE_2425 = {
  Blé: { t: 153.351, ha: 21.58, rdt: 7.10616311399444, nb: 7 },
  "Orge d'hiver": { t: 85.755, ha: 15.67, rdt: 5.472559029993618, nb: 5 },
  Colza: { t: 55.889, ha: 14.87, rdt: 3.7585070611970415, nb: 5 },
  Maïs: { t: 0, ha: 6.68, rdt: null, nb: 0 },
};

const ecran = construireLivraisons({ cultures: CULTURES, livraisons: LIVRAISONS, assolement: ASSOLEMENT });
const onglet = (nom: string): OngletCulture => {
  const o = ecran.onglets.find((x) => x.nom.valeur === nom);
  if (!o) throw new Error(`onglet ${nom} introuvable`);
  return o;
};

describe("Livraisons 2024 / 2025 (base de travail)", () => {
  it("onglets : cultures livrées de l'assolement, dans l'ordre ; ni jachère ni culture absente", () => {
    expect(ecran.onglets.map((o) => o.nom.valeur)).toEqual(["Blé", "Orge d'hiver", "Colza", "Maïs"]);
    expect(ecran.sansCulture).toEqual([]);
  });

  it("poids nets par culture = Synthèse.Tonnage livré ; nb de bons = Synthèse.Nb livraisons", () => {
    for (const [nom, s] of Object.entries(SYNTHESE_2425)) {
      const o = onglet(nom);
      expect(o.nbBons).toBe(s.nb);
      expect(o.livreT.valeur).toBeCloseTo(s.t, 6);
      expect(o.rendement.total.livreT.valeur ?? 0).toBeCloseTo(s.t, 6);
    }
  });

  it("total culture : surface = Synthèse.Surface PAC, rendement = Synthèse.Rendement", () => {
    for (const [nom, s] of Object.entries(SYNTHESE_2425)) {
      const t = onglet(nom).rendement.total;
      expect(t.surfaceHa.valeur).toBeCloseTo(s.ha, 6);
      if (s.rdt === null) expect(t.rendementTHa.valeur).toBeNull();
      else expect(t.rendementTHa.valeur).toBeCloseTo(s.rdt, 9);
    }
  });

  it("rendement par champ : orge (surface décroissante, Sans champ, champ sans livraison)", () => {
    const r = onglet("Orge d'hiver").rendement;
    expect(r.lignes.map((l) => l.nom.valeur)).toEqual(["Pommier", "Faulot", "Quatre Vingt", "Puisot"]);
    const [pommier, faulot, quatreVingt] = r.lignes;
    expect(pommier.livreT.valeur).toBeCloseTo(37.371, 6);
    expect(pommier.rendementTHa.valeur).toBeCloseTo(37.371 / 6.58, 9);
    expect(faulot.livreT.valeur).toBeCloseTo(27.206, 6);
    expect(quatreVingt.livreT).toEqual({ valeur: null, aVerifier: false });
    expect(quatreVingt.rendementTHa.valeur).toBeNull();
    expect(r.sansChamp).toEqual({ nbBons: 1, livreT: { valeur: 21.178, aVerifier: false }, liensAVerifier: 0 });
    // lignes + sans champ = total
    const somme = r.lignes.reduce((a, l) => a + (l.livreT.valeur ?? 0), 0) + (r.sansChamp?.livreT.valeur ?? 0);
    expect(somme).toBeCloseTo(r.total.livreT.valeur!, 9);
  });

  it("blé : tout sur Combe Martin (21 ha), Combe Martin 0,58 sans livraison", () => {
    const r = onglet("Blé").rendement;
    expect(r.lignes[0].nom.valeur).toBe("Combe Martin");
    expect(r.lignes[0].rendementTHa.valeur).toBeCloseTo(153.351 / 21, 9);
    expect(r.lignes[1].nbBons).toBe(0);
    expect(r.sansChamp).toBeNull();
    expect(esp(afficherNombre(r.lignes[0].rendementTHa, 2).texte)).toBe("7,30");
  });

  it("maïs : onglet vide, total sans rendement", () => {
    const o = onglet("Maïs");
    expect(o.lignes).toEqual([]);
    expect(o.rendement.sansChamp).toBeNull();
    expect(o.rendement.total.livreT.valeur).toBeNull();
    expect(o.rendement.lignes.map((l) => l.nom.valeur)).toEqual(["Courrières 5,74", "Charme St Foin"]);
  });

  it("tableau : tri par date puis n° de bon ; colonne Champ ; totaux brut et net", () => {
    const o = onglet("Blé");
    expect(o.lignes.map((l) => l.numeroBl.valeur)).toEqual([
      "1041434640", "1041434660", "1041436710", "1041436740", "1041436780", "1041436840", "1041436890",
    ]);
    expect(o.lignes[0].dateFr.valeur).toBe("03/07/2025");
    expect(o.lignes[0].champ.valeur).toBe("Combe Martin");
    expect(o.poidsBrutKg.valeur).toBe(154900);
    expect(o.poidsNetKg.valeur).toBe(153351);
    expect(onglet("Colza").lignes[0].champ).toEqual({ valeur: null, aVerifier: false });
    expect(esp(afficherNombre(o.livreT, 1, "t").texte)).toBe("153,4 t");
  });

  it("poids net proposé = poids net enregistré pour les 17 bons (brut × (1 − impuretés))", () => {
    for (const [, , , , brut, imp, net] of BONS_2425) expect(poidsNetPropose(brut, imp)).toBe(net);
  });
});

describe("maquette : orge d'hiver (Livraisons.dc.html, NouvelleLivraison.dc.html)", () => {
  // N° BL, net, calibrage, poids calibré, orgettes
  const BONS: [string, number, number, number, number][] = [
    ["1041432800", 21178, 88, 18637, 2541],
    ["1041432820", 13258, 86, 11402, 1856],
    ["1041432850", 24113, 88, 21219, 2894],
    ["1041432890", 25472, 89, 22670, 2802],
    ["1041432900", 1734, 64, 1578, 156],
  ];

  it("poids calibré et orgettes proposés = valeurs des bons", () => {
    for (const [, net, cal, pcal, org] of BONS) {
      expect(poidsCalibrePropose(net, cal)).toBe(Math.round((net * cal) / 100));
      const p = preremplir({ poidsBrutKg: null, impuretesPct: null, poidsNetKg: net, calibragePct: null, poidsCalibreKg: pcal, orgettesKg: null });
      expect(p.retenues.orgettesKg).toBe(org);
    }
  });

  it("préremplissage en chaîne : net → calibré → orgettes ; valeur tapée = valeur retenue", () => {
    const p = preremplir({ poidsBrutKg: 21500, impuretesPct: 1.5, poidsNetKg: null, calibragePct: 88, poidsCalibreKg: null, orgettesKg: null });
    expect(p.proposees).toEqual({ poidsNetKg: 21178, poidsCalibreKg: 18637, orgettesKg: 2541 });
    expect(p.retenues).toEqual(p.proposees);
    const tape = preremplir({ poidsBrutKg: 21500, impuretesPct: 1.5, poidsNetKg: 21000, calibragePct: 88, poidsCalibreKg: null, orgettesKg: 100 });
    expect(tape.proposees.poidsNetKg).toBe(21178);
    expect(tape.retenues).toEqual({ poidsNetKg: 21000, poidsCalibreKg: 18480, orgettesKg: 100 });
    expect(tape.proposees.orgettesKg).toBe(2520);
  });

  it("préremplissage : rien de proposé sans brut ; impuretés vides = 0", () => {
    const vide = preremplir({ poidsBrutKg: null, impuretesPct: 2, poidsNetKg: null, calibragePct: 88, poidsCalibreKg: null, orgettesKg: null });
    expect(vide.proposees).toEqual({ poidsNetKg: null, poidsCalibreKg: null, orgettesKg: null });
    expect(poidsNetPropose(24840, null)).toBe(24840);
    expect(poidsNetPropose(24840, 1)).toBe(24592);
  });

  it("champs du formulaire selon la culture (decisions 27/11)", () => {
    expect(champsDuFormulaire(CULTURES.find((c) => c.id === "cOrge")!.mesuresDeLivraison)).toEqual([
      "date", "numeroBl", "poidsBrutKg", "impuretesPct", "poidsNetKg", "humiditePct",
      "poidsSpecifiqueKgHl", "proteinesPct", "calibragePct", "poidsCalibreKg", "orgettesKg", "grelePct", "observations",
    ]);
    expect(champsDuFormulaire(["Ergot", "Inconnue", "Variété"])).toEqual([
      "date", "numeroBl", "poidsBrutKg", "impuretesPct", "poidsNetKg", "humiditePct", "variete", "ergotPct", "observations",
    ]);
  });

  it("Voir le détail : mesures de la culture avec unités, « — » si vide, mesure hors culture remplie montrée", () => {
    const l: LivraisonCalc = {
      id: "x", numeroBl: "1041434640", date: "2025-07-03", poidsBrutKg: 24840, impuretesPct: 1, poidsNetKg: 24592,
      humiditePct: 12.5, poidsSpecifiqueKgHl: 82.8, proteinesPct: 11.5, variete: "Luxeo", grelePct: 7,
      observations: "Combe Martin", aVerifier: [],
    };
    const d = detailLivraison(l, CULTURES.find((c) => c.id === "cBle")!.mesuresDeLivraison);
    expect(d.map((i) => [i.libelle, esp(i.texte)])).toEqual([
      ["Poids brut", "24 840 kg"],
      ["Impuretés", "1,0 %"],
      ["Poids net", "24 592 kg"],
      ["Humidité", "12,5 %"],
      ["Poids spécifique", "82,8 kg/hl"],
      ["Protéines", "11,5 %"],
      ["Germés", "—"],
      ["Variété", "Luxeo"],
      ["Ergot", "—"],
      ["Grêle", "7 %"],
      ["Observations", "Combe Martin"],
    ]);
  });

  it("liste Champ du formulaire", () => {
    const o = optionsChamp(onglet("Orge d'hiver").assolement);
    expect(o.map((x) => esp(x.libelle))).toEqual([
      "Aucun champ", "Pommier — 6,58 ha", "Faulot — 4,36 ha", "Quatre Vingt — 3,64 ha", "Puisot — 1,09 ha",
    ]);
    expect(o[1].valeur).toBe("Pommier-Orge d'hiver");
  });

  it("lecture des nombres tapés à la française", () => {
    expect(lireNombreFr("12,5")).toBe(12.5);
    expect(lireNombreFr("24 840")).toBe(24840);
    expect(lireNombreFr("")).toBeNull();
    expect(lireNombreFr("12,5,3")).toBeNull();
    expect(lireNombreFr("abc")).toBeNull();
  });
});

describe("données imparfaites", () => {
  it("poids net à vérifier : ligne et totaux « à vérifier », le reste intact", () => {
    const livs = LIVRAISONS.map((l) =>
      l.numeroBl === "1041432820" ? { ...l, poidsNetKg: undefined, aVerifier: [{ cle: "poidsNetKg" }] } : l,
    );
    const e = construireLivraisons({ cultures: CULTURES, livraisons: livs, assolement: ASSOLEMENT });
    const orge = e.onglets.find((o) => o.cultureId === "cOrge")!;
    expect(orge.lignes.find((l) => l.numeroBl.valeur === "1041432820")!.aVerifier).toBe(true);
    expect(orge.poidsNetKg.aVerifier).toBe(true);
    expect(orge.rendement.lignes[0].rendementTHa.aVerifier).toBe(true); // Pommier
    expect(orge.rendement.lignes[1].rendementTHa.valeur).toBeCloseTo(27.206 / 4.36, 9); // Faulot intact
    expect(orge.rendement.total.rendementTHa.aVerifier).toBe(true);
    expect(afficherNombre(orge.poidsNetKg, 0).texte).toBe("à vérifier");
    expect(e.onglets.find((o) => o.cultureId === "cBle")!.poidsNetKg.valeur).toBe(153351);
  });

  it("poids net vide (obligatoire) : à vérifier", () => {
    const livs = LIVRAISONS.map((l) => (l.numeroBl === "1041436350" ? { ...l, poidsNetKg: undefined } : l));
    const e = construireLivraisons({ cultures: CULTURES, livraisons: livs, assolement: ASSOLEMENT });
    expect(e.onglets.find((o) => o.cultureId === "cColza")!.poidsNetKg.aVerifier).toBe(true);
  });

  it("lien Synthèse vide ou culture inconnue : livraison mise de côté « à vérifier »", () => {
    const livs: LivraisonCalc[] = [
      ...LIVRAISONS,
      { id: "orph1", numeroBl: "999", date: "2025-07-10", poidsBrutKg: 100, poidsNetKg: 99, aVerifier: [] },
      { id: "orph2", cultureId: "recInconnu", numeroBl: "998", poidsNetKg: 50, aVerifier: [] },
    ];
    const e = construireLivraisons({ cultures: CULTURES, livraisons: livs, assolement: ASSOLEMENT });
    expect(e.sansCulture.map((l) => l.id)).toEqual(["orph1", "orph2"]);
    expect(e.sansCulture.every((l) => l.aVerifier)).toBe(true);
    expect(e.onglets.find((o) => o.cultureId === "cBle")!.poidsNetKg.valeur).toBe(153351);
  });

  it("lien Assolement vers un champ d'une autre culture : compté sans champ, signalé", () => {
    const livs = LIVRAISONS.map((l) => (l.numeroBl === "1041436350" ? { ...l, assolement: "Pommier-Orge d'hiver" } : l));
    const e = construireLivraisons({ cultures: CULTURES, livraisons: livs, assolement: ASSOLEMENT });
    const colza = e.onglets.find((o) => o.cultureId === "cColza")!;
    expect(colza.lignes.find((l) => l.numeroBl.valeur === "1041436350")!.champ.aVerifier).toBe(true);
    expect(colza.rendement.sansChamp).toMatchObject({ nbBons: 3, liensAVerifier: 1 });
    expect(colza.rendement.total.livreT.valeur).toBeCloseTo(55.889, 6);
    // Le champ Pommier (orge) ne compte pas ce bon
    expect(e.onglets.find((o) => o.cultureId === "cOrge")!.rendement.lignes[0].nbBons).toBe(2);
  });

  it("lien Assolement inconnu : champ « à vérifier » sur la ligne, compté sans champ", () => {
    const livs = LIVRAISONS.map((l) => (l.numeroBl === "1041436350" ? { ...l, assolement: "recSupprime" } : l));
    const e = construireLivraisons({ cultures: CULTURES, livraisons: livs, assolement: ASSOLEMENT });
    const colza = e.onglets.find((o) => o.cultureId === "cColza")!;
    expect(colza.lignes.find((l) => l.numeroBl.valeur === "1041436350")!.champ.aVerifier).toBe(true);
    expect(colza.rendement.sansChamp?.liensAVerifier).toBe(1);
  });

  it("surface d'assolement vide : surface et total à vérifier ; date absente : ligne en dernier", () => {
    const assol = ASSOLEMENT.map((a) => (a.id === "Cerisier-Colza" ? { ...a, surfaceHa: undefined } : a));
    const livs = LIVRAISONS.map((l) => (l.numeroBl === "1041434220" ? { ...l, date: undefined } : l));
    const e = construireLivraisons({ cultures: CULTURES, livraisons: livs, assolement: assol });
    const colza = e.onglets.find((o) => o.cultureId === "cColza")!;
    const cerisier = colza.rendement.lignes.find((l) => l.nom.valeur === "Cerisier")!;
    expect(cerisier.surfaceHa.aVerifier).toBe(true);
    expect(cerisier.rendementTHa.aVerifier).toBe(true);
    expect(cerisier.livreT.valeur).toBeCloseTo(30.92, 6);
    expect(colza.rendement.total.surfaceHa.aVerifier).toBe(true);
    expect(colza.lignes.at(-1)!.numeroBl.valeur).toBe("1041434220");
    expect(colza.lignes.at(-1)!.dateFr).toEqual({ valeur: null, aVerifier: false });
  });

  it("culture « Se livre » décochée mais avec des livraisons : onglet gardé", () => {
    const livs: LivraisonCalc[] = [
      ...LIVRAISONS,
      { id: "j1", cultureId: "cJach", numeroBl: "1", date: "2025-08-01", poidsBrutKg: 10, poidsNetKg: 10, aVerifier: [] },
    ];
    const e = construireLivraisons({ cultures: CULTURES, livraisons: livs, assolement: ASSOLEMENT });
    expect(e.onglets.map((o) => o.nom.valeur).at(-1)).toBe("Jachère");
  });

  it("campagne vide : aucun onglet, rien ne plante", () => {
    const e = construireLivraisons({ cultures: CULTURES, livraisons: [], assolement: [] });
    expect(e).toEqual({ onglets: [], sansCulture: [] });
  });
});

describe("recalculerSaisie (livraison modifiée)", () => {
  const initiale = { poidsBrutKg: "10000", impuretesPct: "0", poidsNetKg: "10000", calibragePct: "90", poidsCalibreKg: "9000", orgettesKg: "1000" };
  const changer = (modifs: Record<string, string>, retapees: string[] = []) => recalculerSaisie(initiale, { ...initiale, ...modifs }, new Set(retapees));

  it("poids brut ou impuretés changés : net, calibré et orgettes repassent à la valeur proposée", () => {
    const s = changer({ poidsBrutKg: "30 000", impuretesPct: "5" });
    expect([s.poidsNetKg, s.poidsCalibreKg, s.orgettesKg]).toEqual(["", "", ""]);
    expect(poidsNetPropose(lireNombreFr(s.poidsBrutKg), lireNombreFr(s.impuretesPct))).toBe(28500);
  });
  it("poids net retapé : gardé ; calibré et orgettes suivent", () => {
    const s = changer({ poidsBrutKg: "30000", poidsNetKg: "29000" }, ["poidsNetKg"]);
    expect([s.poidsNetKg, s.poidsCalibreKg, s.orgettesKg]).toEqual(["29000", "", ""]);
  });
  it("calibrage changé : le net ne bouge pas", () => {
    const s = changer({ calibragePct: "80" });
    expect([s.poidsNetKg, s.poidsCalibreKg, s.orgettesKg]).toEqual(["10000", "", ""]);
  });
  it("rien de changé, autre case, ou valeur remise : l'enregistré est gardé", () => {
    expect(changer({ humiditePct: "13" })).toEqual({ ...initiale, humiditePct: "13" });
    expect(recalculerSaisie(initiale, { ...initiale, poidsBrutKg: "10 000", poidsNetKg: "" }, new Set(["poidsBrutKg"])).poidsNetKg).toBe("10000");
  });
});
