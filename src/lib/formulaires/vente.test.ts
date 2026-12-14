import { describe, expect, it } from "vitest";
import { MESSAGES, planAidePac, validerAidePac, validerVente, type CultureAide, type CultureVente } from "./vente";

// IDs fictifs ; surfaces PAC 24/25 (decisions.md, schema.md « État des données 24/25 »).
const S = { ble: "recSYNBLE0000000a", orge: "recSYNORGE000000a", colza: "recSYNCOLZA00000a", mais: "recSYNMAIS000000a", jach: "recSYNJACH000000a" };
const CULTURES: CultureVente[] = [
  { syntheseId: S.ble, seLivre: true },
  { syntheseId: S.orge, seLivre: true },
  { syntheseId: S.colza, seLivre: true },
  { syntheseId: S.mais, seLivre: true },
  { syntheseId: S.jach, seLivre: false },
];
const AIDE: CultureAide[] = [
  { syntheseId: S.ble, surfaceHa: 21.58 },
  { syntheseId: S.orge, surfaceHa: 15.67 },
  { syntheseId: S.colza, surfaceHa: 14.87 },
  { syntheseId: S.mais, surfaceHa: 6.68 },
  { syntheseId: S.jach, surfaceHa: 5.18 },
];

describe("validerVente", () => {
  const grain = { type: "Vente de grain", date: "2025-12-04", syntheseId: S.ble, quantiteT: "50", montantBrutEur: "8 000", taxesEur: "", cotisationsEur: "12,5" };

  it("vente de grain (maquette ModifierVente) : valeurs à écrire", () => {
    expect(validerVente(grain, CULTURES)).toEqual({
      ok: true,
      valeurs: { syntheseId: S.ble, type: "Vente de grain", date: "2025-12-04", quantiteNetteT: 50, montantBrutEur: 8000, taxesEur: null, cotisationsEur: 12.5 },
    });
  });

  it("paille : pas de quantité écrite (null efface une ancienne quantité), Jachère permise", () => {
    const r = validerVente({ ...grain, type: "Paille / foin", syntheseId: S.jach, quantiteT: "3" }, CULTURES);
    expect(r.ok && r.valeurs.quantiteNetteT).toBeNull();
    expect(r.ok && r.valeurs.syntheseId).toBe(S.jach);
  });

  it("Jachère refusée pour la vente de grain", () => {
    const r = validerVente({ ...grain, syntheseId: S.jach }, CULTURES);
    expect(!r.ok && r.erreurs.syntheseId).toBe(MESSAGES.culture);
  });

  it("obligatoires vides : messages et bandeau de la maquette", () => {
    const r = validerVente({ type: "Vente de grain", syntheseId: S.ble }, CULTURES);
    expect(r).toEqual({
      ok: false,
      erreurs: { date: MESSAGES.date, quantiteT: MESSAGES.quantiteT, montantBrutEur: MESSAGES.montantBrutEur },
      bandeau: "3 champs obligatoires sont vides ou à 0 : corrigez les cases en rouge.",
    });
  });

  it("montant brut négatif accepté (ajustement), quantité négative et texte illisible refusés", () => {
    expect(validerVente({ ...grain, montantBrutEur: "-120,50" }, CULTURES).ok).toBe(true);
    const r = validerVente({ ...grain, quantiteT: "-2", taxesEur: "abc" }, CULTURES);
    expect(!r.ok && r.erreurs).toEqual({ quantiteT: MESSAGES.negatif, taxesEur: MESSAGES.illisible });
    expect(!r.ok && r.bandeau).toBe("2 cases sont à corriger : voyez les cases en rouge.");
  });

  it("modifier un ajustement d'import sans quantité : la quantité peut rester vide", () => {
    const s = { ...grain, quantiteT: "" };
    expect(validerVente(s, CULTURES).ok).toBe(false);
    const r = validerVente(s, CULTURES, { quantiteFacultative: true });
    expect(r.ok && r.valeurs.quantiteNetteT).toBeNull();
  });

  it("type inconnu (Aides PAC passe par son propre formulaire) refusé", () => {
    expect(validerVente({ ...grain, type: "Aides PAC" }, CULTURES).ok).toBe(false);
  });
});

describe("validerAidePac", () => {
  it("14 531,84 € au prorata des surfaces = montants du FARM 24-25", () => {
    const r = validerAidePac({ montantEur: "14 531,84", parts: {} }, AIDE);
    expect(r).toEqual({
      ok: true,
      valeurs: {
        date: null,
        montantEur: 14531.84,
        parts: [
          { syntheseId: S.ble, montantEur: 4901.49 },
          { syntheseId: S.orge, montantEur: 3559.14 },
          { syntheseId: S.colza, montantEur: 3377.44 },
          { syntheseId: S.mais, montantEur: 1517.23 },
          { syntheseId: S.jach, montantEur: 1176.54 },
        ],
      },
    });
  });

  it("une part tapée à la main : les autres se partagent le reste", () => {
    const r = validerAidePac({ montantEur: "1000", parts: { [S.ble]: "500" } }, AIDE);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valeurs.parts[0].montantEur).toBe(500);
    expect(r.valeurs.parts.reduce((a, p) => a + Math.round(p.montantEur * 100), 0)).toBe(100000);
  });

  it("toutes les parts tapées sans tomber juste : refusé avec le reste à répartir", () => {
    const parts = Object.fromEntries(AIDE.map((c) => [c.syntheseId, "100"]));
    const r = validerAidePac({ montantEur: "600", parts }, AIDE);
    expect(r).toEqual({
      ok: false,
      erreurs: { reste: "reste" },
      bandeau: "La répartition par culture doit être égale au montant de l'aide (reste à répartir : 100,00 €).",
    });
  });

  it("montant vide : message de la maquette", () => {
    const r = validerAidePac({ montantEur: "" }, AIDE);
    expect(r).toEqual({ ok: false, erreurs: { montantEur: MESSAGES.montantAide }, bandeau: "Indiquez le montant de l'aide : corrigez la case en rouge." });
  });
});

describe("planAidePac", () => {
  const voulu = {
    date: "2025-06-30",
    montantEur: 300,
    parts: [
      { syntheseId: S.ble, montantEur: 100 },
      { syntheseId: S.orge, montantEur: 200 },
      { syntheseId: S.colza, montantEur: 0 },
    ],
  };

  it("nouvelle aide : une création par part non nulle", () => {
    expect(planAidePac([], voulu)).toEqual({
      creer: [
        { syntheseId: S.ble, montantEur: 100 },
        { syntheseId: S.orge, montantEur: 200 },
      ],
      modifier: [],
      supprimer: [],
    });
  });

  it("modification : rien pour une part identique, mise à jour, suppression d'une part passée à 0 et d'un doublon", () => {
    const existantes = [
      { id: "recP1", syntheseId: S.ble, montantEur: 100, date: "2025-06-30" },
      { id: "recP2", syntheseId: S.orge, montantEur: 150, date: "2025-06-30" },
      { id: "recP3", syntheseId: S.orge, montantEur: 50, date: "2025-06-30" },
      { id: "recP4", syntheseId: S.colza, montantEur: 10, date: "2025-06-30" },
    ];
    expect(planAidePac(existantes, voulu)).toEqual({
      creer: [],
      modifier: [{ id: "recP2", syntheseId: S.orge, montantEur: 200 }],
      supprimer: ["recP3", "recP4"],
    });
  });

  it("rejouable : une fois appliqué, plus rien à faire", () => {
    const apres = [
      { id: "recP1", syntheseId: S.ble, montantEur: 100, date: "2025-06-30" },
      { id: "recP2", syntheseId: S.orge, montantEur: 200, date: "2025-06-30" },
    ];
    expect(planAidePac(apres, voulu)).toEqual({ creer: [], modifier: [], supprimer: [] });
  });

  it("date changée : toutes les parts sont mises à jour", () => {
    const apres = [{ id: "recP1", syntheseId: S.ble, montantEur: 100, date: "2025-07-01" }];
    expect(planAidePac(apres, { ...voulu, parts: [voulu.parts[0]] }).modifier).toEqual([{ id: "recP1", syntheseId: S.ble, montantEur: 100 }]);
  });
});
