import { describe, expect, it } from "vitest";
import { messageBandeau, MESSAGES, nombreVersSaisie, validerLivraison, type ChoixCulture } from "./livraison";

// IDs fictifs (forme Airtable). Valeurs du bon de blé 1041434640 (BL 2025, maquette ModifierLivraison).
const BLE: ChoixCulture = {
  cultureId: "recBLE0000000000a",
  syntheseId: "recSYNBLE0000000a",
  mesuresDeLivraison: ["Poids spécifique", "Protéines", "Germés", "Variété", "Ergot"],
  assolementIds: ["recASSCOMBE00000a"],
};
const ORGE: ChoixCulture = {
  cultureId: "recORGE000000000a",
  syntheseId: "recSYNORGE000000a",
  mesuresDeLivraison: ["Poids spécifique", "Protéines", "Calibrage", "Poids calibré", "Orgettes", "Grêle"],
  assolementIds: [],
};
const MAIS: ChoixCulture = { cultureId: "recMAIS000000000a", syntheseId: "recSYNMAIS000000a", mesuresDeLivraison: [], assolementIds: [] };
const CHOIX = [BLE, ORGE, MAIS];

const bonBle = {
  cultureId: BLE.cultureId,
  assolementId: "recASSCOMBE00000a",
  date: "2025-07-03",
  numeroBl: " 1041434640 ",
  poidsBrutKg: "24 840",
  impuretesPct: "1",
  poidsNetKg: "",
  humiditePct: "12,5",
  poidsSpecifiqueKgHl: "82,8",
  proteinesPct: "11,5",
  observations: "Combe Martin / Luxeo",
};

describe("validerLivraison", () => {
  it("bon de blé complet : poids net proposé = brut × (1 − impuretés), champs du blé seulement", () => {
    const r = validerLivraison(bonBle, CHOIX);
    expect(r).toEqual({
      ok: true,
      valeurs: {
        syntheseId: BLE.syntheseId,
        assolementId: "recASSCOMBE00000a",
        date: "2025-07-03",
        numeroBl: "1041434640",
        poidsBrutKg: 24840,
        impuretesPct: 1,
        poidsNetKg: 24592, // = BL 2025
        humiditePct: 12.5,
        poidsSpecifiqueKgHl: 82.8,
        proteinesPct: 11.5,
        germesPct: null,
        variete: null,
        ergotPct: null,
        observations: "Combe Martin / Luxeo",
      },
    });
  });

  it("poids net tapé à la main = poids net enregistré", () => {
    const r = validerLivraison({ ...bonBle, poidsNetKg: "24 600" }, CHOIX);
    expect(r.ok && r.valeurs.poidsNetKg).toBe(24600);
  });

  it("maïs : seulement les champs de base (aucune mesure écrite)", () => {
    const r = validerLivraison({ ...bonBle, cultureId: MAIS.cultureId, assolementId: "", proteinesPct: "11" }, CHOIX);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(Object.keys(r.valeurs).sort()).toEqual(
      ["syntheseId", "assolementId", "date", "numeroBl", "poidsBrutKg", "impuretesPct", "poidsNetKg", "humiditePct", "observations"].sort(),
    );
    expect(r.valeurs.assolementId).toBeNull();
  });

  it("orge : poids calibré et orgettes proposés en chaîne (net → calibré → orgettes)", () => {
    const r = validerLivraison(
      { cultureId: ORGE.cultureId, date: "2025-07-01", numeroBl: "B1", poidsBrutKg: "20000", impuretesPct: "2", calibragePct: "90" },
      CHOIX,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valeurs.poidsNetKg).toBe(19600);
    expect(r.valeurs.poidsCalibreKg).toBe(17640);
    expect(r.valeurs.orgettesKg).toBe(1960);
  });

  it("champs obligatoires vides : messages de la maquette, rien n'est retenu", () => {
    const r = validerLivraison({ cultureId: BLE.cultureId }, CHOIX);
    expect(r).toEqual({
      ok: false,
      erreurs: {
        date: MESSAGES.date,
        numeroBl: MESSAGES.numeroBl,
        poidsBrutKg: MESSAGES.poidsBrutKg,
        poidsNetKg: MESSAGES.poidsNetKg,
      },
    });
    if (!r.ok) expect(messageBandeau(r.erreurs)).toBe("4 champs obligatoires sont vides ou à 0 : corrigez les cases en rouge.");
  });

  it("poids à 0 refusés ; poids net proposé à 0 aussi", () => {
    const r = validerLivraison({ ...bonBle, poidsBrutKg: "0" }, CHOIX);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erreurs).toEqual({ poidsBrutKg: MESSAGES.poidsBrutKg, poidsNetKg: MESSAGES.poidsNetKg });
  });

  it("nombre illisible, négatif, pourcentage > 100 : case en rouge", () => {
    const r = validerLivraison({ ...bonBle, humiditePct: "douze", proteinesPct: "-1", impuretesPct: "120" }, CHOIX);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.erreurs).toEqual({ humiditePct: MESSAGES.illisible, proteinesPct: MESSAGES.negatif, impuretesPct: MESSAGES.pctTropGrand });
      expect(messageBandeau(r.erreurs)).toBe("3 cases sont à corriger : voyez les cases en rouge.");
    }
  });

  it("date impossible refusée", () => {
    const r = validerLivraison({ ...bonBle, date: "2025-02-30" }, CHOIX);
    expect(!r.ok && r.erreurs.date).toBe(MESSAGES.dateInvalide);
  });

  it("culture absente de la campagne, ou champ d'une autre culture : refusés", () => {
    expect(validerLivraison({ ...bonBle, cultureId: "recINCONNU000000a" }, CHOIX)).toEqual({ ok: false, erreurs: { cultureId: MESSAGES.culture } });
    const r = validerLivraison({ ...bonBle, cultureId: ORGE.cultureId }, CHOIX);
    expect(!r.ok && r.erreurs.assolementId).toBe(MESSAGES.champ);
  });

  it("bandeau au singulier", () => {
    expect(messageBandeau({ numeroBl: MESSAGES.numeroBl })).toBe("1 champ obligatoire est vide ou à 0 : corrigez la case en rouge.");
  });
});

describe("nombreVersSaisie", () => {
  it("garde toutes les décimales, virgule française", () => {
    expect(nombreVersSaisie(12.5)).toBe("12,5");
    expect(nombreVersSaisie(24592)).toBe("24592");
    expect(nombreVersSaisie(undefined)).toBe("");
  });
});
