import { describe, expect, it } from "vitest";
import {
  A_VERIFIER,
  achatPourFormulaire,
  aUnCatalogue,
  bandeauErreursAchat,
  construireAchats,
  culturesAchat,
  culturesCocheesParDefaut,
  erreursAchat,
  listerFactures,
  montantTotalLigne,
  prochaineCleFacture,
  repartirAchat,
  repartitionNecessaire,
  texteControleTotal,
  texteNombreFactures,
  TOUS,
  trier,
  uniteProposee,
  type AchatCalc,
  type SaisieAchat,
  type SyntheseAchatCalc,
  type UsageAchatCalc,
} from "./achats";
import { ACHATS_2425, PRORATA_2425, USAGES_2425 } from "./achats.donnees-2425";

const esp = (s: string) => s.replace(/[  ]/g, " ");
const r2 = (x: number | null) => (x === null ? null : Math.round(x * 100) / 100);

// ---------- Base de travail, campagne 2024 / 2025 (lecture seule, 10/12/2026) ----------

/** Synthèse 2024 / 2025 : culture, ordre, se livre, surface PAC. */
const SYNTHESE: SyntheseAchatCalc[] = (
  [
    ["Jachère", 99, false, 5.18],
    ["Colza", 4, true, 14.87],
    ["Maïs", 5, true, 6.68],
    ["Orge d'hiver", 2, true, 15.670000000000002],
    ["Blé", 1, true, 21.58],
  ] as const
).map(([nom, ordre, seLivre, ha]) => ({
  id: `s${nom}`,
  nomCulture: nom,
  couleur: "#123456",
  ordre,
  seLivre,
  surfacePacHa: ha,
  aVerifier: [],
}));

const ACHATS: AchatCalc[] = ACHATS_2425.map(
  ([cle, libelle, date, type, famille, montant, qte, dest, reste, produit]) => ({
    id: `rec${cle}`,
    cleFacture: cle,
    libelle,
    date: date ?? undefined,
    type,
    famille,
    montantTotal: montant,
    montantProduitEur: montant,
    totalFactureEur: montant,
    quantite: qte ?? undefined,
    destination: dest ?? undefined,
    resteARepartir: reste ?? undefined,
    stockProduit: produit ? `sp${produit}` : undefined,
    aVerifier: [],
  }),
);

describe("écran Achats 2024 / 2025 (base de travail)", () => {
  const ecran = construireAchats({ achats: ACHATS });
  const g = (cle: string) => [...ecran.intrants, ...ecran.autres].find((x) => x.cle === cle)!;

  it("une facture par Clé facture (historique : une ligne = une facture)", () => {
    expect(ecran.factures).toHaveLength(168);
    expect(ecran.factures.every((f) => f.lignes.length === 1 && f.contenu === "")).toBe(true);
  });

  it("montants par groupe : intrants achetés, travaux (Bonus TSA compris), frais généraux", () => {
    const intrants = ecran.intrants.reduce((a, x) => a + (x.totalEur.valeur ?? 0), 0);
    expect(r2(intrants)).toBe(51242.31);
    expect(r2(g("Engrais").totalEur.valeur)).toBe(16395.81);
    expect(r2(g("Désherbants").totalEur.valeur)).toBe(5595.47);
    expect(r2(g("Désherbants").reportEur.valeur)).toBe(2495.84);
    expect(r2(g("Travaux").totalEur.valeur)).toBe(25639.35); // Synthèse 24 120,90 + Bonus TSA 1 518,45 (centimes répartis le 10/12)
    expect(r2(g("Frais généraux").totalEur.valeur)).toBe(19561.39); // = Synthèse
    expect(r2(ecran.tous.totalEur.valeur)).toBe(96443.05);
    expect(r2(ecran.tous.reportEur.valeur)).toBe(5081.45); // = Campagnes.Stock d'ouverture (€)
    expect(ecran.intrants.map((x) => x.cle)).not.toContain("Hors culture");
    expect(ecran.aVerifier).toBeNull();
  });

  it("achats + report − stock au 30/06 = Total intrants de la Synthèse (50 628,48)", () => {
    const achete = ecran.intrants.reduce((a, x) => a + (x.totalEur.valeur ?? 0), 0);
    expect(r2(achete + (ecran.tous.reportEur.valeur ?? 0) - 5695.28)).toBe(50628.48);
  });

  it("reste à répartir : aucun reste anormal (centimes de Clause gasoil et Quad antilimace corrigés le 10/12) ; Bonus TSA normal", () => {
    expect(ecran.nbResteARepartir).toBe(0);
    const anormales = ecran.factures.flatMap((f) => f.lignes).filter((l) => l.resteAnormal);
    expect(anormales.map((l) => l.source.cleFacture).sort()).toEqual([]);
    const tsa = ecran.factures.find((f) => f.cle === "2425-166")!;
    expect(tsa.lignes[0].resteARepartirEur.valeur).toBe(1518.45);
    expect(tsa.aVerifier).toBe(false);
  });

  it("filtre Engrais : titre, colonne Dont, factures de la famille seulement, date récente d'abord", () => {
    const l = listerFactures(ecran, { filtre: "Engrais" });
    expect(l.titre).toBe("Factures : Engrais");
    expect(l.colonneDont).toBe("Dont engrais (€)");
    expect(l.avecStock).toBe(true);
    expect(l.lignes.every((x) => x.facture.groupes.includes("Engrais"))).toBe(true);
    expect(r2(l.lignes.reduce((a, x) => a + (x.dontEur.valeur ?? 0), 0))).toBe(16395.81);
    const dates = l.lignes.map((x) => x.facture.date.valeur).filter((d) => d !== null) as string[];
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it("Tous les achats ; Autres achats : Travaux sans tableau de stock", () => {
    const tous = listerFactures(ecran, { filtre: TOUS });
    expect(tous.titre).toBe("Toutes les factures");
    expect(tous.colonneDont).toBeNull();
    expect(tous.lignes).toHaveLength(168);
    expect(tous.lignes[0].dontEur.valeur).toBeNull();
    const trav = listerFactures(ecran, { filtre: "Travaux" });
    expect(trav.avecStock).toBe(false);
    expect(trav.lignes).toHaveLength(17);
  });

  it("recherche sans accents ni majuscules, sur les libellés", () => {
    const l = listerFactures(ecran, { filtre: TOUS, recherche: "  uree " });
    expect(l.lignes.map((x) => x.facture.cle)).toEqual(["2425-050"]);
    expect(listerFactures(ecran, { filtre: "Engrais", recherche: "zzz" }).lignes).toHaveLength(0);
  });

  it("factures de report : pastille « Report stock », ni Modifier ni Supprimer", () => {
    const f = ecran.factures.find((x) => x.cle === "2425-003")!;
    expect(f.types).toEqual(["Report stock"]);
    expect(f.estReport).toBe(true);
    expect(f.action).toEqual({ modifier: false, supprimer: false });
    expect(f.groupes).toEqual(["Insecticides"]);
  });

  it("répartition au prorata : reproduit au centime les 64 achats 24/25 répartis à l'import (avoirs compris)", () => {
    const cultures = culturesAchat(SYNTHESE);
    const nom = (id: string) => id.slice(1);
    const ko: string[] = [];
    for (const [cle, type, parts] of PRORATA_2425) {
      const montant = Object.values(parts).reduce((a, x) => a + Math.round(x * 100), 0) / 100;
      const typeF = type === "Frais généraux" ? "Frais généraux" : type === "Travaux" ? "Travaux" : "Intrants";
      const cochees = culturesCocheesParDefaut(typeF, cultures);
      const rep = repartirAchat({ montantEur: montant, mode: "eur", cultures, cochees, saisies: {} });
      const calc = Object.fromEntries(rep.parts.filter((p) => p.cochee).map((p) => [nom(p.syntheseId), p.montantEur]));
      if (JSON.stringify(calc) !== JSON.stringify(Object.fromEntries(Object.keys(calc).map((k) => [k, parts[k]]))))
        ko.push(cle);
      expect(rep.resteEur).toBe(0);
      expect(rep.parts.every((p) => !p.cochee || p.mode === "Prorata surfaces")).toBe(true);
    }
    expect(ko).toEqual([]);
    expect(PRORATA_2425).toHaveLength(64);
  });

  it("avoir MSA (2425-158, −402,71 €) réparti comme en base", () => {
    const parts = USAGES_2425["2425-158"];
    const montant = parts.reduce((a, [, m]) => a + Math.round(m * 100), 0) / 100;
    const cultures = culturesAchat(SYNTHESE);
    const rep = repartirAchat({
      montantEur: montant,
      mode: "eur",
      cultures,
      cochees: culturesCocheesParDefaut("Frais généraux", cultures),
      saisies: {},
    });
    expect(montant).toBe(-402.71);
    expect(rep.parts.map((p) => p.montantEur)).toEqual([-135.83, -98.63, -93.6, -42.05, -32.6]);
  });

  it("Modifier l'achat : usages au prorata → aucune saisie ; usages saisis → repris tels quels", () => {
    const syntheseIds = Object.fromEntries(SYNTHESE.map((s) => [s.nomCulture, s.id]));
    const usagesDe = (cle: string): UsageAchatCalc[] =>
      USAGES_2425[cle].map(([culture, montant, mode], i) => ({
        id: `u${cle}-${i}`,
        achat: `rec${cle}`,
        synthese: syntheseIds[culture],
        montantEur: montant,
        mode,
        aVerifier: [],
      }));
    const fg = achatPourFormulaire("2425-129", ACHATS, usagesDe("2425-129"), SYNTHESE)!;
    expect(fg.fournisseur).toBe("credit agricole");
    expect(fg.lignes[0].avecRepartition).toBe(true);
    expect(fg.lignes[0].cochees).toHaveLength(5);
    expect(fg.lignes[0].saisies).toEqual({});

    // Axial Pratic (2425-080) : mis en stock, une part sur une culture à l'import → pas d'usage par culture dans le
    // formulaire, mais les usages existants sont rendus (pour ne rien perdre).
    const axial = achatPourFormulaire("2425-080", ACHATS, usagesDe("2425-080"), SYNTHESE)!;
    expect(axial.lignes[0].destination).toBe("Mis en stock");
    expect(axial.lignes[0].avecRepartition).toBe(false);
    expect(Object.values(axial.lignes[0].usagesParSynthese).flat()).toHaveLength(1);

    expect(achatPourFormulaire("2425-003", ACHATS, [], SYNTHESE)!.estReport).toBe(true);
    expect(achatPourFormulaire("inconnue", ACHATS, [], SYNTHESE)).toBeNull();
  });
});

// ---------- Maquette Achats.dc.html : factures de test (fictives) ----------

const ligneTest = (cle: string, i: number, o: Partial<AchatCalc>): AchatCalc => ({
  id: `${cle}-${i}`,
  cleFacture: cle,
  aVerifier: [],
  ...o,
});

describe("maquette Achats : factures multilignes et mixtes", () => {
  const multi = [
    ligneTest("T1", 1, {
      libelle: "Ammonitrate 33,5 — 2 000 kg",
      montantTotal: 760,
      type: "Intrants",
      famille: "Engrais",
    }),
    ligneTest("T1", 2, { libelle: "Chardex 10 l", montantTotal: 141.6, type: "Intrants", famille: "Désherbants" }),
    ligneTest("T1", 3, {
      libelle: "Frais de livraison (sans quantité)",
      montantTotal: 35,
      type: "Intrants",
      famille: "Engrais",
    }),
    ligneTest("T1", 4, { libelle: "Big bag", montantTotal: 10, type: "Intrants", famille: "Engrais" }),
  ].map((l) => ({ ...l, fournisseur: "Facture multiproduit", date: "2025-03-15", totalFactureEur: 946.6 }));
  const mixte = [
    ligneTest("T2", 1, {
      libelle: "Fientes de poules 20 t",
      montantTotal: 1100,
      type: "Intrants",
      famille: "Composts / fientes",
    }),
    ligneTest("T2", 2, { libelle: "Épandage", montantTotal: 280, type: "Travaux", famille: "Autres travaux" }),
  ].map((l) => ({ ...l, fournisseur: "Facture mixte intrants + travaux", date: "2024-09-20" }));
  const sansDate = ligneTest("T3", 1, {
    libelle: "Gondor 1 l",
    montantTotal: 17.24,
    type: "Intrants",
    famille: "Adjuvants",
  });
  const ecran = construireAchats({ achats: [...multi, ...mixte, sansDate] });

  it("contenu, pastilles, total, écart au total imprimé", () => {
    const f = ecran.factures.find((x) => x.cle === "T1")!;
    expect(f.libelle.valeur).toBe("Facture multiproduit");
    expect(f.contenu).toBe(
      "4 lignes : Ammonitrate 33,5 — 2 000 kg · Chardex 10 l · Frais de livraison (sans quantité) …",
    );
    expect(f.types).toEqual(["Intrants"]);
    expect(f.totalEur.valeur).toBe(946.6);
    expect(f.ecartTotalEur.valeur).toBe(0);
    expect(f.aVerifier).toBe(false);
    const m = ecran.factures.find((x) => x.cle === "T2")!;
    expect(m.types).toEqual(["Intrants", "Travaux"]);
    expect(m.contenu).toBe("2 lignes : Fientes de poules 20 t · Épandage");
    expect(m.totalImprimeEur.valeur).toBeNull();
  });

  it("colonne Dont : seulement les lignes de la famille filtrée", () => {
    const l = listerFactures(ecran, { filtre: "Engrais" });
    expect(l.lignes.map((x) => [x.facture.cle, x.dontEur.valeur])).toEqual([["T1", 805]]);
    const t = listerFactures(ecran, { filtre: "Travaux" });
    expect(t.lignes.map((x) => [x.facture.cle, x.dontEur.valeur])).toEqual([["T2", 280]]);
  });

  it("tris de la maquette ; sans date toujours à la fin", () => {
    const cles = (tri: Parameters<typeof trier>[1]) => trier(ecran.factures, tri).map((f) => f.cle);
    expect(cles("date-desc")).toEqual(["T1", "T2", "T3"]);
    expect(cles("date-asc")).toEqual(["T2", "T1", "T3"]);
    expect(cles("montant-desc")).toEqual(["T2", "T1", "T3"]);
    expect(cles("montant-asc")).toEqual(["T3", "T1", "T2"]);
    expect(cles("libelle")).toEqual(["T2", "T1", "T3"]); // « Facture mixte » < « Facture multiproduit » < « Gondor »
    expect(cles("famille")).toEqual(["T3", "T2", "T1"]); // Adjuvants < Composts / fientes < Engrais
  });

  it("la recherche porte aussi sur le libellé de l'en-tête", () => {
    expect(listerFactures(ecran, { filtre: TOUS, recherche: "MIXTE" }).lignes.map((x) => x.facture.cle)).toEqual([
      "T2",
    ]);
    expect(listerFactures(ecran, { filtre: TOUS, recherche: "épandage" }).lignes.map((x) => x.facture.cle)).toEqual([
      "T2",
    ]);
  });

  it("textes", () => {
    expect(texteNombreFactures(0)).toBe("aucune facture");
    expect(texteNombreFactures(1)).toBe("1 facture");
    expect(texteNombreFactures(12)).toBe("12 factures");
  });
});

describe("données imparfaites (base modifiée à la main)", () => {
  it("type inconnu, montant vide, dates différentes, total imprimé faux : à vérifier sans planter", () => {
    const ecran = construireAchats({
      achats: [
        ligneTest("X", 1, {
          libelle: "a",
          type: "Intrants",
          famille: "Engrais",
          montantTotal: 10,
          date: "2025-01-01",
          totalFactureEur: 25,
        }),
        ligneTest("X", 2, {
          libelle: "b",
          type: "Intrants",
          famille: "Engrais",
          montantTotal: 10,
          date: "2025-01-02",
          totalFactureEur: 25,
        }),
        { id: "rY", libelle: "sans clé", famille: "Engrais", montantTotal: 5, aVerifier: [{ cle: "type" }] },
        { id: "rZ", cleFacture: "Z", type: "Intrants", famille: "Engrais", aVerifier: [] },
        { id: "rW", cleFacture: "W", type: "Intrants", famille: "Travail du sol", montantTotal: 3, aVerifier: [] },
      ],
    });
    const x = ecran.factures.find((f) => f.cle === "X")!;
    expect(x.date.aVerifier).toBe(true);
    expect(x.ecartTotalEur.valeur).toBe(5);
    expect(x.aVerifier).toBe(true);
    expect(ecran.factures.find((f) => f.cle === "rY")!.lignes[0].groupe).toBe(A_VERIFIER);
    expect(ecran.factures.find((f) => f.cle === "W")!.lignes[0].groupe).toBe(A_VERIFIER);
    const z = ecran.factures.find((f) => f.cle === "Z")!;
    expect(z.totalEur.aVerifier).toBe(true);
    expect(ecran.aVerifier!.totalEur.valeur).toBe(8);
    expect(ecran.intrants.find((g) => g.cle === "Engrais")!.totalEur.aVerifier).toBe(true);
    expect(ecran.tous.totalEur.aVerifier).toBe(true);
    // Sans date : rien à vérifier (décision « Pas de fausse date »).
    const sd = construireAchats({
      achats: [
        ligneTest("S", 1, { libelle: "s", type: "Travaux", famille: "Récolte", montantTotal: 1, resteARepartir: 0 }),
      ],
    });
    expect(sd.factures[0].aVerifier).toBe(false);
    expect(sd.factures[0].dateFr.valeur).toBeNull();
  });

  it("Hors culture : groupe à part, hors résultat, jamais de reste anormal", () => {
    const ecran = construireAchats({
      achats: [
        ligneTest("H", 1, {
          libelle: "Nimrod",
          type: "Intrants",
          famille: "Hors culture",
          montantTotal: 45.99,
          resteARepartir: 45.99,
        }),
      ],
    });
    const hc = ecran.intrants.at(-1)!;
    expect([hc.cle, hc.horsResultat, hc.totalEur.valeur]).toEqual(["Hors culture", true, 45.99]);
    expect(ecran.nbResteARepartir).toBe(0);
    expect(listerFactures(ecran, { filtre: "Hors culture" }).avecStock).toBe(false);
  });
});

// ---------- Formulaires NouvelAchat / ModifierAchat ----------

describe("formulaire achat (maquette NouvelAchat / ModifierAchat)", () => {
  const cultures = culturesAchat(SYNTHESE);
  const id = (nom: string) => `s${nom}`;

  it("cultures dans l'ordre ; cochées par défaut hors jachère (intrants, travaux) ou toutes (frais généraux)", () => {
    expect(cultures.map((c) => c.nom)).toEqual(["Blé", "Orge d'hiver", "Colza", "Maïs", "Jachère"]);
    expect(culturesCocheesParDefaut("Travaux", cultures)).not.toContain(id("Jachère"));
    expect(culturesCocheesParDefaut("Frais généraux", cultures)).toHaveLength(5);
  });

  it("montant total = produit + taxes (intrants seulement)", () => {
    expect(montantTotalLigne(1071.1, 20, "Intrants")).toBe(1091.1);
    expect(montantTotalLigne(100, 20, "Travaux")).toBe(100);
    expect(montantTotalLigne(null, 20, "Intrants")).toBeNull();
    expect(montantTotalLigne(-50, null, "Intrants")).toBe(-50);
  });

  it("catalogue, unité, usage par culture", () => {
    expect(aUnCatalogue("Intrants", "Engrais")).toBe(true);
    expect(aUnCatalogue("Intrants", "Divers à répartir")).toBe(false);
    expect(aUnCatalogue("Travaux", "Récolte")).toBe(false);
    expect(uniteProposee("Engrais", null)).toBe("kg");
    expect(uniteProposee("Engrais", "t")).toBe("t");
    expect(uniteProposee("MSA")).toBe("");
    expect(repartitionNecessaire({ type: "Intrants", famille: "Engrais", destination: "Mis en stock" })).toBe(false);
    expect(repartitionNecessaire({ type: "Intrants", famille: "Engrais", destination: "Usage immédiat" })).toBe(true);
    expect(repartitionNecessaire({ type: "Travaux", famille: "Récolte" })).toBe(true);
    expect(repartitionNecessaire({ type: "Travaux", famille: "Bonus TSA" })).toBe(false);
  });

  it("prorata en € : au centime, reste sur la dernière culture cochée", () => {
    const r = repartirAchat({
      montantEur: 100,
      mode: "eur",
      cultures,
      cochees: culturesCocheesParDefaut("Intrants", cultures),
      saisies: {},
    });
    // 58,80 ha hors jachère
    expect(r.parts.map((p) => p.montantEur)).toEqual([36.7, 26.65, 25.29, 11.36, 0]);
    expect(r.resteEur).toBe(0);
    expect(r.erreur).toBeNull();
    expect(r.message).toBe("✓ Tout est réparti");
  });

  it("saisie en € : les autres cultures cochées passent à 0 (décision du 27/11), reste à répartir affiché", () => {
    const cochees = [id("Blé"), id("Colza")];
    const r = repartirAchat({ montantEur: 364.12, mode: "eur", cultures, cochees, saisies: { [id("Blé")]: 72.82 } });
    const colza = r.parts.find((p) => p.syntheseId === id("Colza"))!;
    expect([colza.montantEur, colza.proposee, colza.mode]).toEqual([0, 0, "Prorata surfaces"]);
    expect(r.parts.find((p) => p.syntheseId === id("Blé"))!.mode).toBe("Saisi");
    expect(r.resteEur).toBe(291.3);
    expect(r.erreur).toBe("reste");
    expect(esp(r.message)).toBe("Reste à répartir : 291,30 €");
    const juste = repartirAchat({
      montantEur: 364.12,
      mode: "eur",
      cultures,
      cochees,
      saisies: { [id("Blé")]: 72.82, [id("Colza")]: 291.3 },
    });
    expect(juste.erreur).toBeNull();
    const trop = repartirAchat({ montantEur: 100, mode: "eur", cultures, cochees, saisies: { [id("Blé")]: 120 } });
    expect(trop.parts.find((p) => p.syntheseId === id("Colza"))!.montantEur).toBe(0);
    expect(esp(trop.message)).toBe("Reste à répartir : -20,00 €");
  });

  it("mode % : proposé au prorata ; 100 % saisis → Σ = montant au centime ; 90 % → erreur", () => {
    const cochees = [id("Blé"), id("Orge d'hiver"), id("Colza")];
    const p = repartirAchat({ montantEur: 10, mode: "pct", cultures, cochees, saisies: {} });
    expect(r2(p.totalPct)).toBe(100);
    expect(p.parts.reduce((a, x) => a + x.montantEur, 0)).toBeCloseTo(10, 9);
    const s = repartirAchat({
      montantEur: 10,
      mode: "pct",
      cultures,
      cochees,
      saisies: { [id("Blé")]: 33.33, [id("Orge d'hiver")]: 33.33, [id("Colza")]: 33.34 },
    });
    expect(s.resteEur).toBe(0);
    expect(s.parts.slice(0, 3).map((x) => x.montantEur)).toEqual([3.33, 3.33, 3.34]);
    const ko = repartirAchat({
      montantEur: 10,
      mode: "pct",
      cultures,
      cochees: [id("Blé"), id("Colza")],
      saisies: { [id("Blé")]: 40, [id("Colza")]: 50 },
    });
    expect(ko.erreur).toBe("reste");
    expect(esp(ko.message)).toBe("Total : 90 % au lieu de 100 %");
    const une = repartirAchat({ montantEur: 10, mode: "pct", cultures, cochees, saisies: { [id("Blé")]: 40 } });
    expect(une.parts.slice(0, 3).map((x) => x.montantEur)).toEqual([4, 0, 0]);
    expect(esp(une.message)).toBe("Total : 40 % au lieu de 100 %");
  });

  it("aucune culture cochée → erreur ; montant vide → pas de reste", () => {
    const r = repartirAchat({ montantEur: 50, mode: "eur", cultures, cochees: [], saisies: {} });
    expect(r.erreur).toBe("aucune-culture");
    expect(r.message).toBe("Cochez au moins une culture");
    const v = repartirAchat({ montantEur: null, mode: "eur", cultures, cochees: [id("Blé")], saisies: {} });
    expect(v.resteEur).toBe(0);
    expect(v.parts[0].proposee).toBeNull();
  });

  it("achat de la maquette Modifier (Coop, 1 620,47 €) : aucune erreur", () => {
    const rep = (montant: number, saisies: Record<string, number>) =>
      repartirAchat({ montantEur: montant, mode: "eur", cultures, cochees: Object.keys(saisies), saisies });
    const saisie: SaisieAchat = {
      date: "2025-02-28",
      fournisseur: "Coop",
      totalFactureEur: 1620.47,
      lignes: [
        {
          type: "Intrants",
          famille: "Fongicides",
          produit: "recMetcostar",
          quantite: 5,
          montantProduitEur: 165.25,
          destination: "Usage immédiat",
          repartition: rep(165.25, { [id("Colza")]: 165.25 }),
        },
        {
          type: "Intrants",
          famille: "Antilimaces",
          produit: "recTechno",
          quantite: 75,
          montantProduitEur: 364.12,
          destination: "Usage immédiat",
          repartition: rep(364.12, { [id("Blé")]: 72.82, [id("Colza")]: 291.3 }),
        },
        {
          type: "Intrants",
          famille: "Désherbants",
          produit: "recAvadex",
          quantite: 50,
          montantProduitEur: 1071.1,
          taxesEur: 20,
          destination: "Mis en stock",
        },
      ],
    };
    const e = erreursAchat(saisie);
    expect(e.nombre).toBe(0);
    expect(e.totalLignesEur).toBe(1620.47);
    expect(texteControleTotal(e)).toBe("✓ Égal au total de la facture");
    expect(bandeauErreursAchat(e)).toBeNull();
  });

  it("nouvel achat vide : date, fournisseur, total, produit, montant en rouge", () => {
    const e = erreursAchat({
      date: "",
      fournisseur: " ",
      totalFactureEur: null,
      lignes: [{ type: "Intrants", famille: "Engrais", montantProduitEur: null, destination: "Mis en stock" }],
    });
    expect(e.entete).toEqual(["date", "fournisseur", "totalFacture"]);
    expect(e.lignes).toEqual([["produit", "montant"]]);
    expect(e.nombre).toBe(5);
    expect(texteControleTotal(e)).toBe("Total de la facture à indiquer");
    expect(bandeauErreursAchat(e)).toBe(
      "5 erreurs : corrigez les cases en rouge. Les lignes en erreur ont un point rouge.",
    );
  });

  it("écart au total imprimé, libellé manquant, répartition incomplète ; avoir accepté", () => {
    const e = erreursAchat({
      date: "2026-11-27",
      fournisseur: "ETA",
      totalFactureEur: 500,
      lignes: [
        {
          type: "Travaux",
          famille: "Récolte",
          libelle: "",
          montantProduitEur: 480,
          repartition: repartirAchat({
            montantEur: 480,
            mode: "eur",
            cultures,
            cochees: [id("Blé")],
            saisies: { [id("Blé")]: 400 },
          }),
        },
        {
          type: "Frais généraux",
          famille: "MSA",
          libelle: "Avoir MSA",
          montantProduitEur: -10,
          repartition: repartirAchat({
            montantEur: -10,
            mode: "eur",
            cultures,
            cochees: culturesCocheesParDefaut("Frais généraux", cultures),
            saisies: {},
          }),
        },
      ],
    });
    expect(e.entete).toEqual(["totalFacture"]);
    expect(e.lignes).toEqual([["libelle", "repartition"], []]);
    expect(e.ecartTotalEur).toBe(30);
    expect(esp(texteControleTotal(e))).toBe("✗ Écart avec la facture : -30,00 €");
    expect(bandeauErreursAchat(e)).toBe(
      "3 erreurs : corrigez les cases en rouge (le total des lignes ne correspond pas à la facture). Les lignes en erreur ont un point rouge.",
    );
  });

  it("Bonus TSA : pas d'usage par culture, donc pas d'erreur de répartition", () => {
    const e = erreursAchat({
      date: "2026-11-27",
      fournisseur: "TSA",
      totalFactureEur: 100,
      lignes: [{ type: "Travaux", famille: "Bonus TSA", libelle: "Bonus TSA", montantProduitEur: 100 }],
    });
    expect(e.nombre).toBe(0);
  });

  it("clé d'une nouvelle facture : AANN-A001, sans collision avec les clés d'import", () => {
    expect(prochaineCleFacture(2027, [{ cleFacture: "2627-001" }, { cleFacture: "2526-A004" }])).toBe("2627-A001");
    expect(prochaineCleFacture(2027, [{ cleFacture: "2627-A001" }, { cleFacture: "2627-A009" }, {}])).toBe("2627-A010");
  });
});
