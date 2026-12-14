import { describe, expect, it } from "vitest";
import {
  afficherSurfaceParcelle,
  bandeauErreursAdmin,
  champPourFormulaire,
  cleAssolement,
  construireAdmin,
  controleSurfaces,
  couleurProposee,
  erreursChamp,
  erreursCulture,
  erreursParcelle,
  lieuxDits,
  NOUVEAU_LIEU_DIT,
  optionsCultureAssolement,
  optionsParcelles,
  ordreNouvelleCulture,
  parcelleAEcrire,
  parcellePourFormulaire,
  parcellesChoisies,
  resumerCampagnes,
  suppressionChamp,
  suppressionCulture,
  suppressionLigneAssolement,
  suppressionParcelle,
  surfaceProposee,
  surfaceRetenue,
  texteChampsLivraison,
  TOUJOURS_DEMANDES,
  type AssolementAdminCalc,
  type CampagneAdminCalc,
  type ChampCalc,
  type CultureAdminCalc,
  type ParcelleCalc,
  type SaisieParcelle,
} from "./admin";
import { ASSOLEMENT_2425, ASSOLEMENT_2526, CHAMPS_2425, CHAMPS_2526, PARCELLES_REEL } from "./admin.donnees-reelles";

const esp = (s: string | null) => (s ?? "").replace(/[  ]/g, " ");

// ---------- Référentiel réel (base de travail, 10/12) ----------

const CAMPAGNES: CampagneAdminCalc[] = [
  { id: "k2324", nom: "2023 / 2024", anneeDeRecolte: 2024 },
  { id: "k2425", nom: "2024 / 2025", anneeDeRecolte: 2025 },
  { id: "k2526", nom: "2025 / 2026", anneeDeRecolte: 2026 },
];

const CULTURES: CultureAdminCalc[] = [
  { id: "cJach", nom: "Jachère", ordre: 99, couleur: "#6B7280", affichee: true, seLivre: false, mesuresDeLivraison: [], assolement: ["x"], aVerifier: [] },
  { id: "cBle", nom: "Blé", ordre: 1, couleur: "#C2410C", affichee: true, seLivre: true, mesuresDeLivraison: ["Poids spécifique", "Protéines", "Germés", "Variété", "Ergot"], assolement: ["x"], aVerifier: [] },
  { id: "cOrge", nom: "Orge d'hiver", ordre: 2, couleur: "#2563EB", affichee: true, seLivre: true, mesuresDeLivraison: ["Poids spécifique", "Protéines", "Calibrage", "Poids calibré", "Orgettes", "Grêle"], assolement: ["x"], aVerifier: [] },
  { id: "cColza", nom: "Colza", ordre: 4, couleur: "#CA8A04", affichee: true, seLivre: true, mesuresDeLivraison: ["Poids spécifique", "Grêle"], assolement: ["x"], aVerifier: [] },
  { id: "cMais", nom: "Maïs", ordre: 5, couleur: "#A21CAF", affichee: true, seLivre: true, mesuresDeLivraison: [], assolement: ["x"], aVerifier: [] },
  { id: "cSoja", nom: "Soja", ordre: 7, couleur: "#0D9488", affichee: true, seLivre: true, mesuresDeLivraison: [], assolement: ["x"], aVerifier: [] },
  { id: "cLuz", nom: "Luzerne", ordre: 8, couleur: "#059669", affichee: false, seLivre: true, mesuresDeLivraison: [], aVerifier: [] },
];
const CULTURE = Object.fromEntries(CULTURES.map((c) => [c.nom, c.id]));

const PARCELLES: ParcelleCalc[] = PARCELLES_REEL.map(([section, lieuDit, commune, pac, cad, bail, nb]) => ({
  id: "p" + section,
  section,
  lieuDit,
  commune: commune ?? undefined,
  surfacePacHa: pac,
  surfaceCadastreHa: cad ?? undefined,
  finDeBail: bail ?? undefined,
  nbChamps: nb,
  champs: Array.from({ length: nb }, (_, i) => `ch${section}-${i}`),
  aVerifier: [],
}));

function campagneReelle(campagne: string, champs: typeof CHAMPS_2425, assol: typeof ASSOLEMENT_2425) {
  const ch: ChampCalc[] = champs.map(([nom, sections, surface, nbLiv]) => ({
    id: `${campagne}-${nom}`,
    nom,
    campagne,
    parcelles: sections.map((s) => "p" + s),
    surfacePacHa: surface,
    assolement: assol.filter((a) => a[0] === nom).map((a) => `${campagne}-${a[0]}-${a[1]}`),
    nbAssolements: assol.filter((a) => a[0] === nom).length,
    livraisons: Array.from({ length: nbLiv }, (_, i) => `l${i}`),
    aVerifier: [],
  }));
  const as: AssolementAdminCalc[] = assol.map(([champ, culture, surface, nbLiv]) => ({
    id: `${campagne}-${champ}-${culture}`,
    champ: `${campagne}-${champ}`,
    campagne,
    culture: CULTURE[culture],
    surfaceHa: surface,
    livraisons: Array.from({ length: nbLiv }, (_, i) => `l${i}`),
    aVerifier: [],
  }));
  return { ch, as };
}

const R2425 = campagneReelle("k2425", CHAMPS_2425, ASSOLEMENT_2425);
const R2526 = campagneReelle("k2526", CHAMPS_2526, ASSOLEMENT_2526);
const TOUS_CHAMPS = [...R2425.ch, ...R2526.ch];

const admin = (campagneId: string, assolement: AssolementAdminCalc[], champs = TOUS_CHAMPS) =>
  construireAdmin({ campagneId, campagnes: CAMPAGNES, parcelles: PARCELLES, champs, assolement, cultures: CULTURES });

// ---------- Chiffres réels ----------

describe("chiffres réels (Airtable, base de travail)", () => {
  it("2024 / 2025 : 15 champs, surface champs = surface assolée = 63,98 ha, écart 0", () => {
    const e = admin("k2425", R2425.as);
    expect(e.champs.lignes).toHaveLength(15);
    expect(e.champs.totalHa.valeur).toBeCloseTo(63.98, 6);
    expect(e.assolement.lignes).toHaveLength(15);
    expect(e.assolement.controle.totalAssolementHa.valeur).toBeCloseTo(63.98, 6);
    expect(e.assolement.controle.ok).toBe(true);
    expect(esp(e.assolement.controle.message)).toBe("Écart : 0,00 ha");
    expect(e.assolement.controle.libelle).toBe("✓ Contrôle des surfaces OK");
    expect(e.assolement.controle.champsAVerifier).toEqual([]);
    expect(e.assolement.titre).toBe("Assolement — campagne 2024 / 2025 (récolte 2025)");
  });

  it("2025 / 2026 : 17 champs, 75,33 ha, écart 0 ; le champ sans parcelle est gardé", () => {
    const e = admin("k2526", R2526.as);
    expect(e.champs.lignes).toHaveLength(17);
    expect(e.champs.totalHa.valeur).toBeCloseTo(75.33, 6);
    expect(e.assolement.controle.totalAssolementHa.valeur).toBeCloseTo(75.33, 6);
    expect(e.assolement.controle.ok).toBe(true);
    const autre = e.champs.lignes.find((l) => l.nom.valeur === "Autre (soja 2026)")!;
    expect(autre.parcelles).toEqual([]);
    expect(autre.surfacePacHa.valeur).toBe(1);
  });

  it("parcellaire : 39 parcelles, 88,66 ha (Σ PAC de toutes les parcelles), 20 lieux-dits", () => {
    const p = admin("k2425", R2425.as).parcellaire;
    expect(p.nbParcelles).toBe(39);
    expect(p.surfacePacTotaleHa.valeur).toBeCloseTo(88.6647, 6);
    expect(esp(p.sousTitre)).toBe("39 parcelles · 88,66 ha");
    expect(p.lieuxDits).toHaveLength(20);
    expect(p.lieuDitParDefaut).toBe("Au Pommier");
  });

  it("parcellaire : colonne Champ = champs de la campagne affichée ; seule C 199 se supprime", () => {
    const p = admin("k2425", R2425.as).parcellaire;
    const toutes = p.lieuxDits.flatMap((l) => l.parcelles);
    const parSection = Object.fromEntries(toutes.map((l) => [l.section.valeur, l]));
    expect(parSection["ZC 22"].texteChamps).toBe("Combe Martin");
    expect(parSection["ZC 21"].texteChamps).toBe("Combe Martin 0,58");
    expect(parSection["ZC 22"].suppression).toMatchObject({ possible: false, raison: "Rattachée au champ Combe Martin" });
    // ZC 46 : plus dans aucun champ depuis 2018, mais rattachée à des champs plus anciens.
    expect(parSection["ZC 46"].texteChamps).toBe("— (aucun)");
    expect(parSection["ZC 46"].suppression).toMatchObject({ possible: false, raison: "Rattachée à un champ d’une autre campagne" });
    expect(toutes.filter((l) => l.suppression.possible).map((l) => l.section.valeur)).toEqual(["C 199"]);
    expect(parSection["C 199"].suppression.confirmation).toBe("Supprimer la parcelle C 199 ? Elle n’est rattachée à aucun champ.");
    // Sections dans l'ordre naturel dans un lieu-dit.
    const village = p.lieuxDits.find((l) => l.nom === "Le Village")!;
    expect(village.parcelles.map((l) => l.section.valeur)).toEqual(["C 199", "C 380"]);
  });

  it("parcellaire : surfaces à 3 décimales (4 si la donnée en a 4), cadastre absent = « — », commune absente à vérifier", () => {
    const toutes = admin("k2425", R2425.as).parcellaire.lieuxDits.flatMap((l) => l.parcelles);
    const s = (sec: string) => toutes.find((l) => l.section.valeur === sec)!;
    expect(afficherSurfaceParcelle(s("ZC 22").surfacePacHa).texte).toBe("18,552");
    expect(afficherSurfaceParcelle(s("ZB 102").surfacePacHa).texte).toBe("5,380");
    expect(afficherSurfaceParcelle(s("ZH 10").surfacePacHa).texte).toBe("3,0466");
    expect(afficherSurfaceParcelle(s("ZD 9").surfaceCadastreHa)).toEqual({ texte: "—", etat: "vide" });
    expect(s("Échange Guyard").commune).toEqual({ valeur: null, aVerifier: true });
    expect(s("A 01").finDeBail.valeur).toBe("30/09/2014");
  });

  it("champs : ordre des noms, parcelles triées, campagnes du même nom en plages, suppression interdite", () => {
    const c = admin("k2425", R2425.as).champs.lignes;
    expect(c.map((l) => l.nom.valeur).slice(0, 3)).toEqual(["Cerisier", "Charme St Foin", "Combe Martin"]);
    const cm = c.find((l) => l.nom.valeur === "Combe Martin")!;
    expect(cm.parcelles).toEqual(["ZC 22", "ZC 24"]);
    expect(cm.campagnes).toEqual(["2024 / 2025", "2025 / 2026"]);
    expect(cm.texteCampagnes).toBe("2024 / 2025 → 2025 / 2026");
    expect(c.find((l) => l.nom.valeur === "Charme St Foin")!.texteCampagnes).toBe("2024 / 2025");
    expect(c.every((l) => !l.suppression.possible && l.suppression.raison === "Utilisé dans l’assolement")).toBe(true);
  });

  it("assolement : ordre des cultures puis surface décroissante ; lignes avec livraisons non retirables", () => {
    const a = admin("k2425", R2425.as).assolement;
    expect(a.lignes.slice(0, 3).map((l) => [l.culture.valeur, l.champ.valeur])).toEqual([
      ["Blé", "Combe Martin"],
      ["Blé", "Combe Martin 0,58"],
      ["Orge d'hiver", "Pommier"],
    ]);
    expect(a.lignes.at(-1)!.culture.valeur).toBe("Jachère");
    const cm = a.lignes[0];
    expect(cm.suppression).toMatchObject({ possible: false, raison: "7 livraisons y sont rattachées" });
    expect(a.lignes[1].suppression.possible).toBe(true);
    expect(a.optionsChamp).toHaveLength(15);
    // Luzerne masquée : pas proposée.
    expect(a.optionsCulture.map((o) => o.libelle)).not.toContain("Luzerne");
  });

  it("cultures : ordre, « k / n affichées », champs de la livraison, Jachère sans Modifier", () => {
    const k = admin("k2425", R2425.as).cultures;
    expect(k.lignes.map((l) => l.nom.valeur)).toEqual(["Blé", "Orge d'hiver", "Colza", "Maïs", "Soja", "Luzerne", "Jachère"]);
    expect(k.sousTitre).toBe("6 / 7 affichées dans l'assolement");
    const ble = k.lignes[0];
    expect(ble.texteLivraison).toBe(
      "Date · N° BL · Poids brut · Impuretés · Poids net · Humidité · Poids spécifique · Protéines · Germés · Variété · Ergot · Observations",
    );
    expect(ble.modifiable).toBe(true);
    const jach = k.lignes.at(-1)!;
    expect(jach.texteLivraison).toBe("Pas de livraison");
    expect(jach.modifiable).toBe(false);
    expect(k.lignes.find((l) => l.nom.valeur === "Luzerne")!.suppression.possible).toBe(true);
    expect(ble.suppression).toMatchObject({ possible: false, raison: "Utilisée dans l’assolement" });
  });
});

// ---------- Contrôle des surfaces (cas de la maquette) ----------

describe("controleSurfaces", () => {
  const cel = (v: number | null, aVerifier = false) => ({ valeur: v, aVerifier });
  // Maquette : Les Courrières 7,83 ha = colza 2,09 + maïs 5,74 (un champ, deux cultures).
  const CHAMPS = [
    { id: "cm", nom: { valeur: "En Combe Martin", aVerifier: false }, surfacePacHa: cel(21.58) },
    { id: "co", nom: { valeur: "Les Courrières", aVerifier: false }, surfacePacHa: cel(7.83) },
  ];
  const ok = [
    { champId: "cm", cultureId: "ble", surfaceHa: 21.58 },
    { champId: "co", cultureId: "colza", surfaceHa: 2.09 },
    { champId: "co", cultureId: "mais", surfaceHa: 5.74 },
  ];

  it("champ à deux cultures : Σ cultures = surface du champ → OK", () => {
    const c = controleSurfaces(CHAMPS, ok);
    expect(c.ok).toBe(true);
    expect(c.totalAssolementHa.valeur).toBeCloseTo(29.41, 9);
    expect(esp(c.message)).toBe("Écart : 0,00 ha");
  });

  it("surface modifiée : écart, champ à vérifier, bouton pas OK", () => {
    const c = controleSurfaces(CHAMPS, [ok[0], ok[1], { ...ok[2], surfaceHa: 5 }]);
    expect(c.ok).toBe(false);
    expect(c.libelle).toBe("✗ Contrôle des surfaces pas OK");
    expect(esp(c.message)).toBe("Écart : -0,74 ha");
    expect(c.champsAVerifier.map(esp)).toEqual(["Les Courrières : 7,09 ha en culture pour 7,83 ha de champ"]);
  });

  it("écart global nul mais champs croisés en erreur → pas OK", () => {
    const c = controleSurfaces(CHAMPS, [
      { champId: "cm", cultureId: "ble", surfaceHa: 22 },
      { champId: "co", cultureId: "colza", surfaceHa: 7.41 },
    ]);
    expect(esp(c.message)).toBe("Écart : 0,00 ha");
    expect(c.ok).toBe(false);
    expect(c.champsAVerifier).toHaveLength(2);
  });

  it("erreurs par ligne : champ hors campagne, culture vide, surface 0 ou vide, doublon", () => {
    const c = controleSurfaces(CHAMPS, [
      { champId: "autre", cultureId: "ble", surfaceHa: 1 },
      { champId: "cm", cultureId: null, surfaceHa: 0 },
      { champId: "co", cultureId: "mais", surfaceHa: null },
      { champId: "co", cultureId: "mais", surfaceHa: 7.83 },
    ]);
    expect(c.erreursLignes).toEqual([["champ"], ["culture", "surface"], ["surface", "doublon"], ["doublon"]]);
    expect(c.ok).toBe(false);
  });

  it("champ sans ligne d'assolement : à vérifier ; surface de champ à vérifier : écart à vérifier", () => {
    expect(controleSurfaces(CHAMPS, [ok[0]]).champsAVerifier.map(esp)).toEqual([
      "Les Courrières : 0,00 ha en culture pour 7,83 ha de champ",
    ]);
    const c = controleSurfaces([CHAMPS[0], { ...CHAMPS[1], surfacePacHa: cel(null, true) }], ok);
    expect(c.ecartHa.aVerifier).toBe(true);
    expect(c.message).toBe("Écart : à vérifier ha");
    expect(c.champsAVerifier).toEqual(["Les Courrières : surface du champ à vérifier"]);
  });

  it("clé d'assolement", () => {
    expect(cleAssolement(" Combe Martin ", 2025, "Blé")).toBe("Combe Martin-2025-Blé");
  });
});

// ---------- Données imparfaites ----------

describe("données imparfaites", () => {
  it("assolement vers un champ d'une autre campagne, culture inconnue, surface vide : lignes à vérifier, rien ne plante", () => {
    const as: AssolementAdminCalc[] = [
      ...R2425.as,
      { id: "x1", champ: "k2526-Combe Martin", campagne: "k2425", culture: CULTURE["Blé"], surfaceHa: 1, aVerifier: [] },
      { id: "x2", champ: "k2425-Puisot", campagne: "k2425", culture: "recInconnue", aVerifier: [] },
      { id: "x3", campagne: "k2425", aVerifier: [{ cle: "champ" }] },
    ];
    const e = admin("k2425", as);
    const l = Object.fromEntries(e.assolement.lignes.map((x) => [x.id, x]));
    expect(l.x1.champ.aVerifier).toBe(true);
    expect(l.x1.erreurs).toEqual(["champ"]);
    expect(l.x2.culture.aVerifier).toBe(true);
    expect(l.x2.erreurs).toEqual(["culture", "surface"]);
    expect(l.x2.surfaceHa.aVerifier).toBe(true);
    expect(l.x3.erreurs).toContain("champ");
    expect(e.assolement.controle.ok).toBe(false);
    // Lignes à vérifier en fin de liste (culture inconnue).
    expect(e.assolement.lignes.at(-1)!.aVerifier).toBe(true);
  });

  it("champ sans surface : total à vérifier ; parcelle inconnue « à vérifier » ; nom vide à vérifier", () => {
    const champs = [
      ...R2425.ch.filter((c) => c.nom !== "Puisot"),
      { id: "k2425-Puisot", nom: "", campagne: "k2425", parcelles: ["recInconnue"], assolement: [], aVerifier: [] },
    ];
    const e = admin("k2425", R2425.as, champs);
    expect(e.champs.totalHa.aVerifier).toBe(true);
    const p = e.champs.lignes.find((l) => l.id === "k2425-Puisot")!;
    expect(p.nom.aVerifier).toBe(true);
    expect(p.parcelles).toEqual(["à vérifier"]);
    expect(p.suppression.possible).toBe(true);
    expect(e.assolement.controle.ecartHa.aVerifier).toBe(true);
  });

  it("parcelle sans lieu-dit : groupe « à vérifier » en dernier ; campagne inconnue : écran vide", () => {
    const e = construireAdmin({
      campagneId: "kInconnue",
      campagnes: CAMPAGNES,
      parcelles: [...PARCELLES, { id: "pX", section: "ZZ 1", surfacePacHa: 1, aVerifier: [] }],
      champs: TOUS_CHAMPS,
      assolement: [],
      cultures: [],
    });
    expect(e.parcellaire.lieuxDits.at(-1)).toMatchObject({ nom: null, aVerifier: true });
    expect(e.champs.lignes).toEqual([]);
    expect(e.assolement.titre).toBe("Assolement — campagne à vérifier");
    expect(e.cultures.sousTitre).toBe("0 / 0 affichées dans l'assolement");
  });
});

// ---------- Suppressions interdites ----------

describe("suppressions", () => {
  it("parcelle : Nb champs ou lien suffit à bloquer ; Nb champs à vérifier bloque", () => {
    expect(suppressionParcelle({ id: "p", section: "ZB 23", nbChamps: 5, aVerifier: [] }).possible).toBe(false);
    expect(suppressionParcelle({ id: "p", section: "ZB 23", champs: ["c"], aVerifier: [] }).possible).toBe(false);
    expect(suppressionParcelle({ id: "p", section: "X", aVerifier: [{ cle: "nbChamps" }] }).possible).toBe(false);
    expect(suppressionParcelle({ id: "p", section: "C 199", nbChamps: 0, champs: [], aVerifier: [] })).toEqual({
      possible: true,
      raison: null,
      confirmation: "Supprimer la parcelle C 199 ? Elle n’est rattachée à aucun champ.",
    });
    expect(suppressionParcelle({ id: "p", section: "ZC 22", champs: ["c"], aVerifier: [] }, ["Combe Martin", "Autre"]).raison).toBe(
      "Rattachée au champ Combe Martin, Autre",
    );
  });

  it("champ : assolement, puis livraisons ; sinon confirmation de la maquette", () => {
    expect(suppressionChamp({ id: "c", nom: "A", nbAssolements: 1, aVerifier: [] }).raison).toBe("Utilisé dans l’assolement");
    expect(suppressionChamp({ id: "c", nom: "A", livraisons: ["l"], aVerifier: [] }).raison).toBe("Des livraisons y sont rattachées");
    expect(suppressionChamp({ id: "c", nom: "La Perrode", aVerifier: [] })).toEqual({
      possible: true,
      raison: null,
      confirmation: "Supprimer le champ La Perrode ? Ses parcelles restent dans le parcellaire.",
    });
  });

  it("ligne d'assolement et culture", () => {
    expect(suppressionLigneAssolement({ livraisons: ["l"] }).raison).toBe("1 livraison y est rattachée");
    expect(suppressionLigneAssolement({}).confirmation).toBe("Retirer cette ligne de l'assolement ?");
    expect(suppressionCulture({ id: "c", nom: "Pois", synthese: ["s"], aVerifier: [] }).raison).toBe("Utilisée dans le compte d’exploitation");
    expect(suppressionCulture({ id: "c", nom: "Pois", aVerifier: [] }).possible).toBe(true);
  });
});

// ---------- Cultures ----------

describe("cultures", () => {
  it("toujours demandés, texte de livraison, listes de l'assolement", () => {
    expect(TOUJOURS_DEMANDES).toBe("Date · N° BL · Poids brut · Impuretés · Poids net · Humidité · Observations");
    expect(texteChampsLivraison({ seLivre: true, mesuresDeLivraison: ["Grêle", "Poids spécifique", "Inconnue"] })).toBe(
      "Date · N° BL · Poids brut · Impuretés · Poids net · Humidité · Poids spécifique · Grêle · Observations",
    );
    const o = optionsCultureAssolement(CULTURES, "cLuz");
    expect(o.map((x) => x.libelle)).toEqual(["Blé", "Orge d'hiver", "Colza", "Maïs", "Soja", "Luzerne", "Jachère"]);
    expect(optionsCultureAssolement(CULTURES, "recInconnue").at(-1)).toMatchObject({ valeur: "recInconnue", libelle: "à vérifier" });
  });

  it("nouvelle culture : couleur libre de la palette, ordre avant la Jachère, nom obligatoire et unique", () => {
    expect(couleurProposee(CULTURES)).toBe("#0891B2");
    expect(couleurProposee([{ couleur: "#0891b2" }])).toBe("#EA580C");
    expect(ordreNouvelleCulture(CULTURES)).toBe(9);
    expect(ordreNouvelleCulture([{ ordre: 99 }])).toBe(1);
    expect(erreursCulture({ nom: "  " }, CULTURES)).toEqual(["nom"]);
    expect(erreursCulture({ nom: "ble" }, CULTURES)).toEqual(["nomDejaPris"]);
    expect(erreursCulture({ nom: "Pois" }, CULTURES)).toEqual([]);
  });
});

// ---------- Formulaire Parcelle ----------

describe("formulaire parcelle", () => {
  const VIDE: SaisieParcelle = {
    lieuDit: "", nouveauLieuDit: "", section: "", commune: "", surfacePac: "", surfaceCadastre: "", proprietaire: "", finDeBail: "",
  };

  it("lieux-dits : uniques, alphabétiques", () => {
    const l = lieuxDits(PARCELLES);
    expect(l).toHaveLength(20);
    expect(l[0]).toBe("Au Pommier");
    expect(l).toContain("Les Courrières");
  });

  it("tout vide : 4 erreurs ; surface cadastre, propriétaire et fin de bail facultatifs (Nardis, 14/12)", () => {
    const e = erreursParcelle(VIDE);
    expect(Object.keys(e).sort()).toEqual(["commune", "lieuDit", "section", "surfacePac"]);
    expect(e.surfacePac).toBe("La surface ne peut pas être vide ou à 0.");
    expect(bandeauErreursAdmin(5)).toBe("5 erreurs : corrigez les cases en rouge.");
    expect(bandeauErreursAdmin(1)).toBe("1 erreur : corrigez les cases en rouge.");
    expect(bandeauErreursAdmin(0)).toBeNull();
  });

  it("nouveau lieu-dit sans nom, surface à 0 ou illisible, section déjà prise", () => {
    const e = erreursParcelle(
      { ...VIDE, lieuDit: NOUVEAU_LIEU_DIT, section: "zc  22", commune: "Bouhans", surfacePac: "0", surfaceCadastre: "abc" },
      PARCELLES,
    );
    expect(e).toEqual({
      nouveauLieuDit: "Indiquez le nom du lieu-dit.",
      section: "Cette section existe déjà.",
      surfacePac: "La surface ne peut pas être vide ou à 0.",
      surfaceCadastre: "La surface ne peut pas être à 0.",
    });
  });

  it("Modifier la parcelle ZC 22 : valeurs de départ, aucune erreur (sa propre section), valeurs à écrire", () => {
    const zc22 = { ...PARCELLES.find((p) => p.section === "ZC 22")!, proprietaire: "Propriétaire E" };
    const s = parcellePourFormulaire(zc22);
    expect(s).toMatchObject({ lieuDit: "En Combe Martin", section: "ZC 22", surfacePac: "18,552", surfaceCadastre: "18,372" });
    expect(erreursParcelle(s, PARCELLES, zc22.id)).toEqual({});
    expect(parcelleAEcrire({ ...s, lieuDit: NOUVEAU_LIEU_DIT, nouveauLieuDit: " Le Haut ", section: "ZC  22 " })).toEqual({
      section: "ZC 22",
      lieuDit: "Le Haut",
      commune: "Bouhans et Feurg",
      surfacePacHa: 18.552,
      surfaceCadastreHa: 18.372,
      proprietaire: "Propriétaire E",
      finDeBail: null,
    });
  });
});

// ---------- Formulaire Champ ----------

describe("formulaire champ", () => {
  // Cas réel 2016 / 2017 : ZO 19 et ZO 22 dans « Charme St Foin » et « Charme St Foin (jachère) ».
  const P = [
    { id: "pZO19", section: "ZO 19", lieuDit: "Charme St Foin", surfacePacHa: 0.965, aVerifier: [] },
    { id: "pZO22", section: "ZO 22", lieuDit: "Charme St Foin", surfacePacHa: 2.22, aVerifier: [] },
    { id: "pZC22", section: "ZC 22", lieuDit: "En Combe Martin", surfacePacHa: 18.552, aVerifier: [] },
    { id: "pZC21", section: "ZC 21", lieuDit: "En Combe Martin", surfacePacHa: 0.478, aVerifier: [] },
  ];
  const C: ChampCalc[] = [
    { id: "a", nom: "Charme St Foin", campagne: "k1617", parcelles: ["pZO19", "pZO22"], surfacePacHa: 3, aVerifier: [] },
    { id: "b", nom: "Charme St Foin (jachère)", campagne: "k1617", parcelles: ["pZO19", "pZO22"], surfacePacHa: 0.22, aVerifier: [] },
    { id: "c", nom: "Combe Martin", campagne: "k1617", parcelles: ["pZC22"], surfacePacHa: 21, aVerifier: [] },
    { id: "d", nom: "Combe Martin", campagne: "k1516", parcelles: ["pZC22", "pZC21"], surfacePacHa: 21.5, aVerifier: [] },
  ];
  const ctx = { parcelles: P, champs: C, campagneId: "k1617" };

  it("parcelle libre : surface entière ; parcelle déjà dans 2 champs : divisée par 3 (nouveau champ)", () => {
    expect(surfaceProposee(ctx, ["pZC21"])).toBe(0.478);
    const parts = parcellesChoisies(ctx, ["pZO19", "pZO22"]);
    expect(parts.map((p) => esp(p.libelle))).toEqual([
      "ZO 19 · Charme St Foin · 0,322 ha (partagée)",
      "ZO 22 · Charme St Foin · 0,74 ha (partagée)",
    ]);
    expect(surfaceProposee(ctx, ["pZO19", "pZO22"])).toBe(1.0617);
    expect(surfaceProposee(ctx, [])).toBeNull();
  });

  it("Modifier : le champ modifié ne compte pas (÷ 2) ; les champs d'une autre campagne non plus", () => {
    const m = { ...ctx, champId: "a" };
    expect(surfaceProposee(m, ["pZO19", "pZO22"])).toBe(1.5925);
    // ZC 21 est dans un champ de 2015 / 2016 seulement : pas partagée en 2016 / 2017.
    expect(parcellesChoisies(m, ["pZC21"])[0].partagee).toBe(false);
  });

  it("options : sans les parcelles choisies, recherche sans accents, « déjà dans : … »", () => {
    const o = optionsParcelles(ctx, ["pZO19"], "");
    expect(o.map((x) => x.section)).toEqual(["ZO 22", "ZC 21", "ZC 22"]);
    expect(o[0].deja).toBe("(déjà dans : Charme St Foin, Charme St Foin (jachère))");
    expect(o.find((x) => x.section === "ZC 21")!.deja).toBe("");
    expect(optionsParcelles(ctx, [], "combe").map((x) => x.section)).toEqual(["ZC 21", "ZC 22"]);
    expect(optionsParcelles(ctx, [], "zo 2").map((x) => x.section)).toEqual(["ZO 22"]);
    expect(esp(o.find((x) => x.section === "ZC 22")!.surfacePac)).toBe("18,552");
  });

  it("erreurs : tout vide (3, parcelles facultatives), surface proposée retenue, surface tapée prioritaire", () => {
    const vide = { nom: "", parcelles: [], campagnes: [], surfacePac: "" };
    expect(Object.keys(erreursChamp(vide, ctx, null)).sort()).toEqual(["campagnes", "nom", "surfacePac"]);
    expect(erreursChamp({ nom: "Autre (soja)", parcelles: [], campagnes: ["k1617"], surfacePac: "11,35" }, ctx, null)).toEqual({});
    const s = { nom: "Nouveau", parcelles: ["pZC21"], campagnes: ["k1617"], surfacePac: "" };
    expect(erreursChamp(s, ctx, 0.478)).toEqual({});
    expect(surfaceRetenue(s, 0.478)).toBe(0.478);
    expect(surfaceRetenue({ surfacePac: "0,5" }, 0.478)).toBe(0.5);
    expect(erreursChamp({ ...s, surfacePac: "0" }, ctx, 0.478).surfacePac).toBe("La surface ne peut pas être à 0.");
    expect(erreursChamp({ ...s, surfacePac: "x" }, ctx, 0.478).surfacePac).toBeDefined();
  });

  it("nom déjà pris dans une campagne cochée (sauf le champ modifié)", () => {
    const camps = [{ id: "k1617", nom: "2016 / 2017" }, { id: "k1718", nom: "2017 / 2018" }];
    const s = { nom: "combe martin", parcelles: ["pZC22"], campagnes: ["k1617", "k1718"], surfacePac: "21" };
    expect(erreursChamp(s, { champs: C, campagnes: camps }, null).nom).toBe("Un champ porte déjà ce nom en 2016 / 2017.");
    expect(erreursChamp(s, { champs: C, campagnes: camps, champId: "c" }, null).nom).toBeUndefined();
  });

  it("Modifier : valeurs de départ = la ligne de sa campagne", () => {
    expect(champPourFormulaire(C[2])).toEqual({ nom: "Combe Martin", parcelles: ["pZC22"], campagnes: ["k1617"], surfacePac: "21" });
    expect(champPourFormulaire({ id: "z", aVerifier: [] })).toEqual({ nom: "", parcelles: [], campagnes: [], surfacePac: "" });
  });

  it("plages de campagnes", () => {
    expect(
      resumerCampagnes([
        { id: "3", nom: "2016 / 2017", anneeDeRecolte: 2017 },
        { id: "1", nom: "2014 / 2015", anneeDeRecolte: 2015 },
        { id: "2", nom: "2015 / 2016", anneeDeRecolte: 2016 },
        { id: "5", nom: "2019 / 2020", anneeDeRecolte: 2020 },
      ]),
    ).toBe("2014 / 2015 → 2016 / 2017, 2019 / 2020");
  });
});
