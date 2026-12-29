import { describe, expect, it } from "vitest";
import { afficherNombre as afficherMontant } from "./livraisons";
import {
  afficherDate,
  aidePacPourFormulaire,
  bandeauErreursAidePac,
  bandeauErreursVente,
  construireVentes,
  culturesAidePac,
  culturesPourVente,
  erreursVente,
  montantNetVente,
  prixMoyenVente,
  prochainNumeroAidePac,
  repartirAidePac,
  resumeOnglet,
  sousTitreOnglet,
  type OngletVentes,
  type SyntheseVentesCalc,
  type VenteCalc,
} from "./ventes";

const esp = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");

// ---------- Base de travail, campagne 2024 / 2025 (lecture seule, 10/12/2026) ----------

/** Synthèse 2024 / 2025 : culture, ordre, se livre, surface PAC, tonnage livré, Total chiffre d'affaires. */
const SYNTHESE_2425: [string, number, boolean, number, number, number][] = [
  ["Jachère", 99, false, 5.18, 0, 1340.34],
  ["Colza", 4, true, 14.87, 55.889, 33860.8],
  ["Maïs", 5, true, 6.68, 0, 8066.8],
  ["Orge d'hiver", 2, true, 15.670000000000002, 85.755, 29474.71],
  ["Blé", 1, true, 21.58, 153.351, 29845.05],
];
const SYNTHESE: SyntheseVentesCalc[] = SYNTHESE_2425.map(([nom, ordre, seLivre, ha, t]) => ({
  id: `s${nom}`,
  culture: `c${nom}`,
  nomCulture: nom,
  couleur: "#123456",
  ordre,
  seLivre,
  surfacePacHa: ha,
  tonnageLivreT: t,
  aVerifier: [],
}));

const G = "Vente de grain", P = "Paille / foin", A = "Aides PAC", I = "Indemnité grêle";
const AJ = "AJUSTEMENT IMPORT : encaissé FARM 24-25 − contrats Prix Moyens.";

/** Les 28 ventes 2024 / 2025 : culture, N°, type, date, quantité nette, montant brut (= net), n° aide PAC, note. */
const VENTES_2425: [string, number, string, string | null, number | null, number, string | null, string][] = [
  ["Blé", 19, P, "2025-06-30", null, 394.91, null, "FARM 24-25, ligne PAILLE/FOIN."],
  ["Blé", 24, A, "2025-06-30", null, 4901.49, "PAC-2025-1", ""],
  ["Blé", 1, G, "2025-10-10", 25, 4025, null, ""],
  ["Blé", 2, G, "2025-10-24", 25, 3925, null, ""],
  ["Blé", 3, G, "2025-10-28", 25, 4025, null, ""],
  ["Blé", 4, G, "2025-12-04", 50, 8000, null, ""],
  ["Blé", 5, G, "2025-12-10", 28.331, 4476.3, null, ""],
  ["Blé", 6, G, null, null, 97.35, null, AJ],
  ["Colza", 7, G, "2025-01-13", 12.5, 6050, null, ""],
  ["Colza", 8, G, "2025-02-19", 12.5, 6250, null, ""],
  ["Colza", 26, A, "2025-06-30", null, 3377.44, "PAC-2025-1", ""],
  ["Colza", 23, I, "2025-06-30", null, 3515, null, ""],
  ["Colza", 9, G, "2025-08-08", 12.5, 5925, null, ""],
  ["Colza", 10, G, "2025-10-31", 12.5, 6087.5, null, ""],
  ["Colza", 11, G, "2025-11-17", 5.889, 2873.83, null, ""],
  ["Colza", 12, G, null, null, -217.97, null, AJ],
  ["Jachère", 21, P, "2025-06-30", null, 163.8, null, ""],
  ["Jachère", 28, A, "2025-06-30", null, 1176.54, "PAC-2025-1", ""],
  ["Maïs", 27, A, "2025-06-30", null, 1517.23, "PAC-2025-1", ""],
  ["Maïs", 16, G, "2025-11-06", 25, 4200, null, ""],
  ["Maïs", 17, G, "2026-04-24", 20.763, 3508.95, null, ""],
  ["Maïs", 18, G, null, null, -1159.38, null, AJ],
  ["Orge d'hiver", 20, P, "2025-06-30", null, 286.76, null, ""],
  ["Orge d'hiver", 22, I, "2025-06-30", null, 12227.25, null, ""],
  ["Orge d'hiver", 25, A, "2025-06-30", null, 3559.14, "PAC-2025-1", ""],
  ["Orge d'hiver", 14, G, "2025-07-31", 10.249, 1486.11, null, ""],
  ["Orge d'hiver", 13, G, "2025-07-31", 75.506, 12080.96, null, ""],
  ["Orge d'hiver", 15, G, null, null, -165.51, null, AJ],
];
const VENTES: VenteCalc[] = VENTES_2425.map(([culture, numero, type, date, q, brut, pac, note]) => ({
  id: `v${numero}`,
  numero,
  synthese: `s${culture}`,
  type,
  date: date ?? undefined,
  quantiteNetteT: q ?? undefined,
  montantBrutEur: brut,
  montantNetEur: brut,
  numeroAidePac: pac ?? undefined,
  note,
  aVerifier: [],
}));

const ecran = construireVentes({ synthese: SYNTHESE, ventes: VENTES });
const onglet = (nom: string, e = ecran): OngletVentes => {
  const o = e.onglets.find((x) => x.nom.valeur === nom);
  if (!o) throw new Error(`onglet ${nom} introuvable`);
  return o;
};

describe("Ventes 2024 / 2025 (base de travail)", () => {
  it("onglets : toutes les cultures de la campagne, Jachère comprise, dans l'ordre Cultures.Ordre", () => {
    expect(ecran.onglets.map((o) => o.nom.valeur)).toEqual(["Blé", "Orge d'hiver", "Colza", "Maïs", "Jachère"]);
    expect(ecran.sansCulture).toEqual([]);
  });

  it("total net par culture = Synthèse.Total chiffre d'affaires ; total = 102 587,70", () => {
    let total = 0;
    for (const [nom, , , , , ca] of SYNTHESE_2425) {
      const t = onglet(nom).totalNetEur;
      expect(t.aVerifier).toBe(false);
      expect(t.valeur).toBeCloseTo(ca, 2);
      total += t.valeur ?? 0;
    }
    expect(total).toBeCloseTo(102587.7, 2);
  });

  it("ventes nettes de grain et quantité vendue = Synthèse", () => {
    const attendu: Record<string, [number, number]> = {
      Blé: [24548.65, 153.331],
      "Orge d'hiver": [13401.56, 85.755],
      Colza: [26968.36, 55.889],
      Maïs: [6549.57, 45.763],
    };
    for (const [nom, [net, q]] of Object.entries(attendu)) {
      const g = onglet(nom).grain;
      expect(g.netEur.valeur).toBeCloseTo(net, 2);
      expect(g.quantiteT.valeur).toBeCloseTo(q, 6);
    }
    expect(onglet("Jachère").grain.quantiteT.valeur).toBe(0);
  });

  it("tri de la maquette : grain par date (ajustement sans date à la fin), puis paille, aides PAC, grêle", () => {
    expect(onglet("Orge d'hiver").lignes.map((l) => l.numero)).toEqual([13, 14, 15, 20, 25, 22]);
    expect(onglet("Colza").lignes.map((l) => l.type.valeur)).toEqual([G, G, G, G, G, G, A, I]);
    expect(onglet("Blé").lignes.map((l) => l.numero)).toEqual([1, 2, 3, 4, 5, 6, 19, 24]);
  });

  it("cumul vente et part de la récolte vendue (blé : 153,331 t / 153,351 t livrées)", () => {
    const l = onglet("Blé").lignes;
    expect(l.map((x) => x.cumulT.valeur)).toEqual([25, 50, 75, 125, expect.closeTo(153.331, 6), null, null, null]);
    expect(l[0].partVenduePct.valeur).toBeCloseTo((25 / 153.351) * 100, 9);
    expect(l[4].partVenduePct.valeur).toBeCloseTo(99.98695802440155, 9);
    expect(l[4].largeurBarrePct).toBeCloseTo(99.987, 3);
    expect(afficherMontant(l[4].partVenduePct, 0, "%").texte).toBe("100 %");
    // Ajustement import : vente de grain sans quantité → pas de cumul ni de barre.
    expect(l[5].complement).toBe("ajustement import");
    expect(l[5].partVenduePct.valeur).toBeNull();
    expect(l[5].largeurBarrePct).toBeNull();
    expect(onglet("Blé").partVenduePct.valeur).toBeCloseTo(99.98695802440155, 9);
  });

  it("maïs 2025 sans bon de livraison : cumul affiché, part de la récolte « — »", () => {
    const o = onglet("Maïs");
    expect(o.lignes[0].cumulT.valeur).toBe(25);
    expect(o.lignes[0].partVenduePct).toEqual({ valeur: null, aVerifier: false });
    expect(o.partVenduePct.valeur).toBeNull();
  });

  it("aides PAC : menu « Modifier l'aide PAC », pas de suppression ; ventes : Modifier + Supprimer", () => {
    const pac = onglet("Blé").lignes.find((l) => l.estAidePac)!;
    expect(pac.action).toEqual({ modifier: "aide-pac", supprimable: false });
    expect(pac.numeroAidePac.valeur).toBe("PAC-2025-1");
    expect(onglet("Blé").lignes[0].action).toEqual({ modifier: "vente", supprimable: true });
  });

  it("textes : sous-titre de l'onglet et résumé (maquette)", () => {
    expect(esp(sousTitreOnglet(onglet("Blé")))).toBe("8 ventes · 29 845 € net");
    expect(esp(resumeOnglet(onglet("Blé")))).toBe(
      "Grain : 153,3 t vendues · prix moyen 160,10 €/t · Total net : 29 845,05 €",
    );
    expect(esp(resumeOnglet(onglet("Jachère")))).toBe("Total net : 1 340,34 €");
    expect(afficherDate(onglet("Blé").lignes[5].dateFr).texte).toBe("sans date");
    expect(afficherDate(onglet("Blé").lignes[0].dateFr).texte).toBe("10/10/2025");
  });
});

describe("Ventes : maquette Ventes.dc.html", () => {
  // Orge de la maquette : 2 ventes de grain, paille, aide PAC, grêle ; récolte 85,755 t.
  const synthese: SyntheseVentesCalc[] = [
    { id: "s", nomCulture: "Orge d'hiver", ordre: 2, surfacePacHa: 15.67, tonnageLivreT: 85.755, aVerifier: [] },
  ];
  const v = (id: string, type: string, date: string | undefined, q: number | undefined, brut: number): VenteCalc => ({
    id, synthese: "s", type, date, quantiteNetteT: q, montantBrutEur: brut, aVerifier: [],
  });
  const e = construireVentes({
    synthese,
    ventes: [
      v("i", I, undefined, undefined, 12227.25),
      v("a", A, undefined, undefined, 3559.14),
      v("g2", G, "2025-07-31", 75.5, 12080),
      v("p", P, undefined, undefined, 286.76),
      v("g1", G, "2025-07-31", 10.2, 1479),
    ].map((x) => (x.type === A ? { ...x, numeroAidePac: "PAC-2025-1" } : x)),
  });
  const o = e.onglets[0];

  it("lignes, net recalculé sans formule, cumul et part (10,2 → 85,7 t ; 100 %)", () => {
    expect(o.lignes.map((l) => l.id)).toEqual(["g1", "g2", "p", "a", "i"]);
    expect(o.lignes.map((l) => l.montantNetEur.valeur)).toEqual([1479, 12080, 286.76, 3559.14, 12227.25]);
    expect(o.lignes[1].cumulT.valeur).toBeCloseTo(85.7, 9);
    expect(afficherMontant(o.lignes[0].partVenduePct, 0, "%").texte).toBe("12 %");
    expect(afficherMontant(o.lignes[1].partVenduePct, 0, "%").texte).toBe("100 %");
  });

  it("résumé : « Grain : 85,7 t vendues · prix moyen 158,21 €/t · Total net : 29 632,15 € »", () => {
    expect(esp(resumeOnglet(o))).toBe("Grain : 85,7 t vendues · prix moyen 158,21 €/t · Total net : 29 632,15 €");
    expect(esp(sousTitreOnglet(o))).toBe("5 ventes · 29 632 € net");
  });

  it("taxes et cotisations déduites ; onglet sans vente", () => {
    const e2 = construireVentes({
      synthese: [...synthese, { id: "s2", nomCulture: "Maïs", ordre: 5, surfacePacHa: 6.68, aVerifier: [] }],
      ventes: [{ id: "x", synthese: "s", type: G, quantiteNetteT: 10, montantBrutEur: 1000, taxesEur: 20, cotisationsEur: 5.5, aVerifier: [] }],
    });
    expect(onglet("Orge d'hiver", e2).lignes[0].montantNetEur.valeur).toBe(974.5);
    expect(onglet("Maïs", e2).nbVentes).toBe(0);
    expect(sousTitreOnglet(onglet("Maïs", e2))).toBe("aucune vente");
  });

  it("part vendue > 100 % : valeur affichée telle quelle, barre plafonnée", () => {
    const e3 = construireVentes({
      synthese: [{ ...synthese[0], tonnageLivreT: 50 }],
      ventes: [{ id: "x", synthese: "s", type: G, quantiteNetteT: 60, montantBrutEur: 9000, aVerifier: [] }],
    });
    expect(e3.onglets[0].lignes[0].partVenduePct.valeur).toBeCloseTo(120, 9);
    expect(e3.onglets[0].lignes[0].largeurBarrePct).toBe(100);
  });
});

describe("Ventes : données imparfaites", () => {
  const synthese: SyntheseVentesCalc[] = [
    { id: "s", nomCulture: "Blé", ordre: 1, surfacePacHa: 21.58, tonnageLivreT: 100, aVerifier: [] },
  ];

  it("type inconnu, montant brut vide, quantité à vérifier : « à vérifier », totaux aussi ; rien ne plante", () => {
    const e = construireVentes({
      synthese,
      ventes: [
        { id: "a", synthese: "s", type: G, date: "2025-08-01", quantiteNetteT: 20, montantBrutEur: 3000, aVerifier: [] },
        { id: "b", synthese: "s", type: G, date: "2025-09-01", montantBrutEur: 3000, aVerifier: [{ cle: "quantiteNetteT" }] },
        { id: "c", synthese: "s", type: G, date: "2025-10-01", quantiteNetteT: 10, montantBrutEur: 1500, aVerifier: [] },
        { id: "d", synthese: "s", aVerifier: [{ cle: "type" }], montantBrutEur: 10 },
        { id: "e", synthese: "s", type: P, aVerifier: [] },
      ],
    });
    const o = e.onglets[0];
    expect(o.lignes.map((l) => l.id)).toEqual(["a", "b", "c", "e", "d"]);
    expect(o.lignes[0].cumulT.valeur).toBe(20);
    expect(o.lignes[1].cumulT.aVerifier).toBe(true);
    expect(o.lignes[2].cumulT.aVerifier).toBe(true);
    expect(o.lignes[2].partVenduePct.aVerifier).toBe(true);
    expect(o.lignes[2].largeurBarrePct).toBeNull();
    expect(o.lignes[3].montantBrutEur.aVerifier).toBe(true);
    expect(o.lignes[3].aVerifier).toBe(true);
    expect(o.lignes[4].type.aVerifier).toBe(true);
    expect(o.totalNetEur.aVerifier).toBe(true);
    expect(o.grain.quantiteT.aVerifier).toBe(true);
    expect(resumeOnglet(o)).toBe("Grain : à vérifier vendues · prix moyen à vérifier · Total net : à vérifier");
    expect(sousTitreOnglet(o)).toBe("5 ventes · à vérifier");
  });

  it("vente sans ligne Synthèse ou liée à une autre campagne : à part, à vérifier", () => {
    const e = construireVentes({
      synthese,
      ventes: [
        { id: "x", type: G, montantBrutEur: 100, aVerifier: [] },
        { id: "y", synthese: "autre", type: G, montantBrutEur: 100, aVerifier: [] },
      ],
    });
    expect(e.onglets[0].nbVentes).toBe(0);
    expect(e.sansCulture.map((l) => [l.id, l.aVerifier])).toEqual([["x", true], ["y", true]]);
  });

  it("aide PAC sans n° : à vérifier ; récolte à vérifier → part à vérifier ; vente sans date pas à vérifier", () => {
    const e = construireVentes({
      synthese: [{ ...synthese[0], tonnageLivreT: undefined, aVerifier: [{ cle: "tonnageLivreT" }] }],
      ventes: [
        { id: "a", synthese: "s", type: A, montantBrutEur: 100, aVerifier: [] },
        { id: "g", synthese: "s", type: G, quantiteNetteT: 5, montantBrutEur: 100, aVerifier: [] },
      ],
    });
    const [g, a] = e.onglets[0].lignes;
    expect(a.numeroAidePac.aVerifier).toBe(true);
    expect(a.aVerifier).toBe(true);
    expect(g.aVerifier).toBe(false);
    expect(g.partVenduePct.aVerifier).toBe(true);
  });

  it("ristourne de la coopérative (21/22) : grain sans quantité, complément « ristourne »", () => {
    const e = construireVentes({
      synthese,
      ventes: [{ id: "r", synthese: "s", type: G, date: "2022-06-30", montantBrutEur: 295.49, cleImport: "V2022-Blé-RIST", aVerifier: [] }],
    });
    expect(e.onglets[0].lignes[0].complement).toBe("ristourne");
    expect(e.onglets[0].lignes[0].cumulT.valeur).toBeNull();
  });
});

describe("Formulaire Nouvelle vente", () => {
  it("montant net et prix moyen", () => {
    expect(montantNetVente(8000, null, null)).toBe(8000);
    expect(montantNetVente(1000, 20, 5.5)).toBe(974.5);
    expect(montantNetVente(null, 20, null)).toBeNull();
    expect(prixMoyenVente(8000, 50)).toBe(160);
    expect(prixMoyenVente(8000, null)).toBeNull();
    expect(prixMoyenVente(8000, 0)).toBeNull();
  });

  it("erreurs : date, quantité (grain seulement), montant brut vides ou à 0", () => {
    expect(erreursVente({ type: G, date: "", quantiteT: 0, montantBrutEur: null })).toEqual([
      "date",
      "quantiteT",
      "montantBrutEur",
    ]);
    expect(erreursVente({ type: P, date: "2026-11-27", quantiteT: null, montantBrutEur: 120 })).toEqual([]);
    expect(bandeauErreursVente(["date", "quantiteT"])).toBe(
      "2 champs obligatoires sont vides ou à 0 : corrigez les cases en rouge.",
    );
    expect(bandeauErreursVente(["date"])).toBe("1 champ obligatoire est vide ou à 0 : corrigez les cases en rouge.");
    expect(bandeauErreursVente([])).toBeNull();
  });

  it("cultures : celles de la campagne dans l'ordre ; Jachère grisée pour le grain seulement", () => {
    const grain = culturesPourVente(G, SYNTHESE);
    expect(grain.map((c) => [c.nom, c.desactivee])).toEqual([
      ["Blé", false],
      ["Orge d'hiver", false],
      ["Colza", false],
      ["Maïs", false],
      ["Jachère", true],
    ]);
    expect(culturesPourVente(P, SYNTHESE).every((c) => !c.desactivee)).toBe(true);
  });
});

describe("Formulaire aide PAC", () => {
  const cultures = culturesAidePac(SYNTHESE);

  it("cultures de la répartition : surface > 0, ordre Cultures.Ordre, Jachère en dernier ; 63,98 ha", () => {
    expect(cultures.map((c) => c.nom)).toEqual(["Blé", "Orge d'hiver", "Colza", "Maïs", "Jachère"]);
    const r = repartirAidePac({ montantEur: 14531.84, cultures, saisies: {} });
    expect(r.surfaceTotaleHa).toBeCloseTo(63.98, 9);
  });

  it("14 531,84 € au prorata = exactement les parts du FARM 24-25 (et de la base)", () => {
    const r = repartirAidePac({ montantEur: 14531.84, cultures, saisies: {} });
    expect(r.parts.map((p) => p.proposeeEur)).toEqual([4901.49, 3559.14, 3377.44, 1517.23, 1176.54]);
    expect(r.parts.map((p) => p.retenueEur)).toEqual([4901.49, 3559.14, 3377.44, 1517.23, 1176.54]);
    expect(r.totalEur).toBe(14531.84);
    expect(r.resteEur).toBe(0);
    expect(r.erreurs).toEqual([]);
    expect(r.parts[0].pct).toBeCloseTo((4901.49 / 14531.84) * 100, 9);
  });

  it("reste des arrondis sur la dernière culture : 100 € sur 3 × 1 ha → 33,33 / 33,33 / 33,34", () => {
    const c3 = ["a", "b", "c"].map((id) => ({ syntheseId: id, surfaceHa: 1 }));
    const r = repartirAidePac({ montantEur: 100, cultures: c3, saisies: {} });
    expect(r.parts.map((p) => p.retenueEur)).toEqual([33.33, 33.33, 33.34]);
    expect(r.resteEur).toBe(0);
  });

  it("part saisie à la main : les autres se partagent le reste au prorata ; saisie trop forte → reste négatif", () => {
    const r = repartirAidePac({ montantEur: 14531.84, cultures, saisies: { sBlé: 5000 } });
    expect(r.parts[0]).toMatchObject({ retenueEur: 5000, proposeeEur: 0, saisie: true });
    const autres = r.parts.slice(1).map((p) => p.retenueEur);
    expect(autres.reduce((a, b) => a + b, 0)).toBeCloseTo(9531.84, 9);
    expect(r.parts[1].retenueEur).toBe(Math.round((953184 * 15.670000000000002) / 42.4) / 100);
    expect(r.resteEur).toBe(0);
    expect(r.aDesSaisies).toBe(true);

    const trop = repartirAidePac({ montantEur: 100, cultures, saisies: { sBlé: 150 } });
    expect(trop.parts.slice(1).every((p) => p.retenueEur === 0)).toBe(true);
    expect(trop.resteEur).toBe(-50);
    expect(trop.erreurs).toEqual(["reste"]);
    expect(esp(bandeauErreursAidePac(trop) ?? "")).toMatch(
      /^La répartition par culture doit être égale au montant de l'aide \(reste à répartir : [-−]50,00 €\)\.$/,
    );
  });

  it("toutes les parts saisies : reste = montant − Σ saisies", () => {
    const saisies = Object.fromEntries(cultures.map((c) => [c.syntheseId, 1000]));
    const r = repartirAidePac({ montantEur: 5000.01, cultures, saisies });
    expect(r.resteEur).toBe(0.01);
    expect(r.erreurs).toEqual(["reste"]);
  });

  it("montant vide ou à 0 : erreur « montant », pas de valeur grise", () => {
    const r = repartirAidePac({ montantEur: null, cultures, saisies: {} });
    expect(r.erreurs).toEqual(["montant"]);
    expect(r.parts.every((p) => p.proposeeEur === null && p.retenueEur === 0 && p.pct === null)).toBe(true);
    expect(r.resteEur).toBe(0);
    expect(bandeauErreursAidePac(r)).toBe("Indiquez le montant de l'aide : corrigez la case en rouge.");
    expect(repartirAidePac({ montantEur: 0, cultures, saisies: {} }).erreurs).toEqual(["montant"]);
  });

  it("surfaces vides : tout sur la dernière culture, rien ne plante", () => {
    const r = repartirAidePac({
      montantEur: 10,
      cultures: [{ syntheseId: "a", surfaceHa: null }, { syntheseId: "b", surfaceHa: 0 }],
      saisies: {},
    });
    expect(r.parts.map((p) => p.retenueEur)).toEqual([0, 10]);
  });

  it("Modifier l'aide PAC 24/25 : montant 14 531,84, parts = prorata → aucune saisie", () => {
    const a = aidePacPourFormulaire("PAC-2025-1", VENTES, SYNTHESE);
    expect(a.montantEur).toBe(14531.84);
    expect(a.saisies).toEqual({});
    expect(a.date).toEqual({ valeur: "2025-06-30", aVerifier: false });
    expect(Object.values(a.partsParSynthese).flat()).toHaveLength(5);
    expect(a.partsHorsCampagne).toEqual([]);
  });

  it("Modifier une aide qui n'est pas au prorata (25/26 : soja sans part) : parts reprises telles quelles", () => {
    const syn: SyntheseVentesCalc[] = [
      { id: "b", nomCulture: "Blé", ordre: 1, surfacePacHa: 15.81, aVerifier: [] },
      { id: "s", nomCulture: "Soja", ordre: 7, surfacePacHa: 11.35, aVerifier: [] },
    ];
    const ventes: VenteCalc[] = [
      { id: "p1", synthese: "b", type: A, numeroAidePac: "PAC-2026-1", montantBrutEur: 3601.96, date: "2026-06-30", aVerifier: [] },
    ];
    const a = aidePacPourFormulaire("PAC-2026-1", ventes, syn);
    expect(a.saisies).toEqual({ b: 3601.96, s: 0 });
    const r = repartirAidePac({ montantEur: a.montantEur, cultures: culturesAidePac(syn), saisies: a.saisies });
    expect(r.resteEur).toBe(0);
  });

  it("n° de la prochaine aide PAC", () => {
    expect(prochainNumeroAidePac(2025, VENTES)).toBe("PAC-2025-2");
    expect(prochainNumeroAidePac(2027, VENTES)).toBe("PAC-2027-1");
  });
});
