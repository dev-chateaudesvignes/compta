import { describe, expect, it } from "vitest";
import type { AssolementAdminCalc, ChampDeCampagne } from "@/lib/calculs/admin";
import { MESURES_LIVRAISON } from "@/lib/calculs/admin";
import {
  erreurNouvelleCulture,
  erreursOptionsParcelle,
  MESSAGE_LIGNE_LIVREE,
  mesuresDansLOrdre,
  planAssolement,
  saisieAssolementSchema,
  saisieCultureSchema,
  validerAssolement,
  type LigneAssolementVoulue,
} from "./admin";

const R = (n: number) => `rec${String(n).padStart(14, "0")}`;
const CH1 = R(1), CH2 = R(2), BLE = R(10), ORGE = R(11);
const champ = (id: string, nom: string, ha: number): ChampDeCampagne => ({ id, nom: { valeur: nom, aVerifier: false }, surfacePacHa: { valeur: ha, aVerifier: false } });
const champs = [champ(CH1, "Combe Martin", 21), champ(CH2, "Pommier", 6.58)];
const cultures = new Set([BLE, ORGE]);
const exist = (id: string, ch: string, cu: string, ha: number, livraisons: string[] = []): AssolementAdminCalc => ({ id, champ: ch, culture: cu, surfaceHa: ha, livraisons, aVerifier: [] });

describe("erreursOptionsParcelle", () => {
  const options = { lieuxDits: ["Au Pommier"], communes: ["Auvet"] };
  it("options existantes ou vides : pas d'erreur (vide = contrôlé ailleurs)", () => {
    expect(erreursOptionsParcelle({ lieuDit: "Au Pommier", commune: "Auvet" }, options)).toEqual({});
    expect(erreursOptionsParcelle({ lieuDit: "", commune: "" }, options)).toEqual({});
  });
  it("option inconnue refusée (pas de nouvelle option créée)", () => {
    expect(erreursOptionsParcelle({ lieuDit: "Ailleurs", commune: "Paris" }, options)).toEqual({ lieuDit: "Choisissez un lieu-dit.", commune: "Choisissez une commune." });
  });
});

describe("validerAssolement", () => {
  const ctx = (existantes: AssolementAdminCalc[] = []) => ({ champs, cultures, existantes, affichees: existantes.map((a) => a.id) });
  it("lignes justes → lignes voulues en nombres", () => {
    const r = validerAssolement(
      [
        { id: R(20), champId: CH1, cultureId: BLE, surface: "21" },
        { id: null, champId: CH2, cultureId: ORGE, surface: "6,58" },
      ],
      ctx([exist(R(20), CH1, BLE, 21)]),
    );
    expect(r).toEqual({ ok: true, lignes: [{ id: R(20), champId: CH1, cultureId: BLE, surfaceHa: 21 }, { id: null, champId: CH2, cultureId: ORGE, surfaceHa: 6.58 }] });
  });
  it("écart de total : enregistré quand même", () => {
    expect(validerAssolement([{ id: null, champId: CH1, cultureId: BLE, surface: "3" }], ctx()).ok).toBe(true);
  });
  it("ligne vide, doublon : messages par ligne + bandeau", () => {
    const r = validerAssolement(
      [
        { id: null, champId: null, cultureId: null, surface: "" },
        { id: null, champId: CH1, cultureId: BLE, surface: "1" },
        { id: null, champId: CH1, cultureId: BLE, surface: "2" },
      ],
      ctx(),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erreurs[0]).toEqual(["Ce champ n’est pas déclaré sur la campagne.", "Choisissez une culture.", "La surface ne peut pas être vide ou à 0."]);
    expect(r.erreurs[1]).toEqual(["Ce champ a déjà cette culture."]);
    expect(r.bandeau).toBe("3 lignes sont à corriger.");
  });
  it("surface à 0 et culture inconnue refusées", () => {
    const r = validerAssolement([{ id: null, champId: CH1, cultureId: R(99), surface: "0" }], ctx());
    expect(r.ok || r.bandeau).toBe("1 ligne est à corriger.");
  });
  it("ligne retirée avec livraisons : refusée", () => {
    const r = validerAssolement([], ctx([exist(R(20), CH1, BLE, 21, [R(50)])]));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.bandeau).toBe("Une ligne retirée a des livraisons : elle ne peut pas être retirée.");
  });
  it("ligne retirée sans livraison : acceptée", () => {
    expect(validerAssolement([], ctx([exist(R(20), CH1, BLE, 21)])).ok).toBe(true);
  });
});

describe("planAssolement", () => {
  /** Écran à jour : il montre toutes les lignes de la base. */
  const plan = (ex: AssolementAdminCalc[], vs: LigneAssolementVoulue[], affichees = ex.map((a) => a.id)) => planAssolement(ex, vs, affichees);
  const v = (id: string | null, ch: string, cu: string, ha: number): LigneAssolementVoulue => ({ id, champId: ch, cultureId: cu, surfaceHa: ha });
  it("rien ne change → aucune écriture", () => {
    expect(plan([exist(R(20), CH1, BLE, 21)], [v(R(20), CH1, BLE, 21)])).toEqual({ creer: [], modifier: [], supprimer: [] });
  });
  it("surface modifiée, ligne ajoutée, ligne retirée", () => {
    const p = plan([exist(R(20), CH1, BLE, 21), exist(R(21), CH2, BLE, 6.58)], [v(R(20), CH1, BLE, 20), v(null, CH2, ORGE, 6.58)]);
    expect(p.modifier).toEqual([{ id: R(20), ligne: v(R(20), CH1, BLE, 20) }]);
    expect(p.creer).toEqual([v(null, CH2, ORGE, 6.58)]);
    expect(p.supprimer).toEqual([R(21)]);
  });
  it("rejeu : une ligne ajoutée reprend la ligne déjà créée (même champ et culture)", () => {
    const p = plan([exist(R(20), CH1, BLE, 21), exist(R(22), CH2, ORGE, 6.58)], [v(R(20), CH1, BLE, 21), v(null, CH2, ORGE, 6.58)]);
    expect(p).toEqual({ creer: [], modifier: [], supprimer: [] });
  });
  it("écart sous 1/10 000 ha ignoré ; ligne « à vérifier » réécrite", () => {
    expect(plan([exist(R(20), CH1, BLE, 21.00001)], [v(R(20), CH1, BLE, 21)]).modifier).toEqual([]);
    const av = { ...exist(R(20), CH1, BLE, 21), aVerifier: [{ cle: "surfaceHa" }] };
    expect(plan([av], [v(R(20), CH1, BLE, 21)]).modifier).toHaveLength(1);
  });
  it("ligne ajoutée dans un autre onglet, pas affichée ici : gardée (C-04)", () => {
    const p = plan([exist(R(20), CH1, BLE, 21), exist(R(23), CH2, BLE, 2)], [v(R(20), CH1, BLE, 20)], [R(20)]);
    expect(p.supprimer).toEqual([]);
    expect(p.modifier).toHaveLength(1);
  });
});

describe("cultures", () => {
  it("nom obligatoire et nouveau (accents ignorés)", () => {
    const existantes = [{ nom: "Blé" }];
    expect(erreurNouvelleCulture({ nom: " " }, existantes)).toBe("Indiquez le nom de la culture.");
    expect(erreurNouvelleCulture({ nom: "ble" }, existantes)).toBe("Cette culture existe déjà.");
    expect(erreurNouvelleCulture({ nom: "Pois" }, existantes)).toBeNull();
  });
  it("schéma : couleur #hex, mesures connues seulement", () => {
    expect(saisieCultureSchema.safeParse({ nom: "Pois", couleur: "#16A34A", mesures: [MESURES_LIVRAISON[0]] }).success).toBe(true);
    expect(saisieCultureSchema.safeParse({ nom: "Pois", couleur: "vert", mesures: [] }).success).toBe(false);
    expect(saisieCultureSchema.safeParse({ nom: "Pois", couleur: "#16A34A", mesures: ["Inconnue"] }).success).toBe(false);
  });
  it("mesures remises dans l'ordre de la liste", () => {
    const [a, b] = MESURES_LIVRAISON;
    expect(mesuresDansLOrdre([b, "Inconnue", a])).toEqual([a, b]);
  });
  it("schéma d'assolement : ids Airtable seulement", () => {
    expect(saisieAssolementSchema.safeParse([{ id: null, champId: "x", cultureId: null, surface: "1" }]).success).toBe(false);
  });
});

describe("ligne d'assolement avec des livraisons (S-14)", () => {
  const livree = exist(R(20), CH1, BLE, 21, [R(50)]);
  const valider = (o: object) =>
    validerAssolement([{ id: R(20), champId: CH1, cultureId: BLE, surface: "21", ...o }], { champs, cultures, existantes: [livree], affichees: [R(20)] });
  it("culture ou champ changé : refusé ; surface : acceptée", () => {
    for (const o of [{ cultureId: ORGE }, { champId: CH2 }]) {
      const r = valider(o);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.erreurs[0]).toContain(MESSAGE_LIGNE_LIVREE);
    }
    expect(valider({ surface: "20" }).ok).toBe(true);
  });
  it("surface avec un point : message qui montre la bonne écriture", () => {
    const r = valider({ surface: "20.5" });
    expect(!r.ok && r.erreurs[0]).toEqual(["Pas de point : écrivez 20,5."]);
  });
});
