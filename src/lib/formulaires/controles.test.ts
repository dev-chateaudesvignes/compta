/** Contrôles de saisie tranchés le 15/12/2026 (decisions.md). Les références sont celles du bug tracker. */
import { describe, expect, it } from "vitest";
import { erreursParcelle } from "@/lib/calculs/admin";
import { lireNombreFr, messagePoint } from "@/lib/calculs/livraisons";
import { validerAchat, type AchatEcrit, type SaisieLigneBrute } from "./achat";
import { compatible, empreinteFacture } from "./empreinte-achat";
import { creeDepuisEssais } from "./essais";
import { validerLivraison } from "./livraison";
import { validerAidePac, validerVente } from "./vente";

const campagnes = [{ nom: "2025 / 2026", dateDeDebut: "2025-07-01", dateDeFin: "2026-06-30", anneeDeRecolte: 2026 }];

describe("nombres (S-06, S-07)", () => {
  it("la virgule est le seul séparateur", () => {
    for (const t of ["1.234", "12.5", "1.234,56", "12,5,6", "abc", ""]) expect(lireNombreFr(t), t).toBeNull();
    expect(["12 500 €", "1 234,50 ", "−5", "-5", "1 234,5", ",5"].map(lireNombreFr)).toEqual([12500, 1234.5, -5, -5, 1234.5, 0.5]);
  });
  it("message qui montre la bonne écriture", () => {
    expect(messagePoint("1.234")).toBe("Pas de point : écrivez 1234 ou 1,234.");
    expect(messagePoint("12.5")).toBe("Pas de point : écrivez 12,5.");
    expect(messagePoint("1.234,56")).toBe("Pas de point : écrivez 1234,56.");
    expect(messagePoint("abc")).toBeNull();
    expect(messagePoint("12,5")).toBeNull();
  });
});

describe("livraison", () => {
  const choix = [{ cultureId: "c", syntheseId: "recSYNTHESE000001", mesuresDeLivraison: ["Calibrage"], assolementIds: [] }];
  const saisie = { cultureId: "c", date: "2026-06-15", numeroBl: "bl 12", poidsBrutKg: "1000" };
  const valider = (o: object, ctx = {}) => validerLivraison({ ...saisie, ...o }, choix, { campagnes, ...ctx });
  const erreurs = (o: object, ctx = {}) => {
    const r = valider(o, ctx);
    return r.ok ? {} : r.erreurs;
  };
  it("N° de bon en majuscules ; N° existant non réécrit (S-20)", () => {
    const r = valider({});
    expect(r.ok && r.valeurs.numeroBl).toBe("BL 12");
    const m = valider({ numeroBl: "RECONST-Blé-1" }, { numeroActuel: "RECONST-Blé-1" });
    expect(m.ok && m.valeurs.numeroBl).toBe("RECONST-Blé-1");
  });
  it("net plus grand que le brut (S-05)", () => expect(erreurs({ poidsNetKg: "5000" }).poidsNetKg).toMatch(/plus grand/));
  it("date hors de toute campagne (S-04), sauf la date déjà enregistrée", () => {
    expect(erreurs({ date: "2999-01-01" }).date).toBe("Cette date n'est dans aucune campagne.");
    expect(erreurs({ date: "2026-02-31" }).date).toBeTruthy();
    expect(valider({ date: "2001-01-02" }, { dateActuelle: "2001-01-02" }).ok).toBe(true);
  });
});

describe("vente et aide PAC", () => {
  const cultures = [{ syntheseId: "recSYNTHESE000001", seLivre: true, nom: "Blé" }, { syntheseId: "recSYNTHESE000002", seLivre: true, nom: "Orge" }];
  const vente = (o: object) => validerVente({ type: "Vente de grain", syntheseId: "recSYNTHESE000001", date: "2026-01-15", quantiteT: "10", ...o }, cultures as never, { campagnes });
  it("taxes + cotisations plus grandes que la vente (S-08)", () => {
    const r = vente({ montantBrutEur: "100", taxesEur: "60", cotisationsEur: "50" });
    expect(!r.ok && r.erreurs.taxesEur).toBe("Les taxes sont plus grandes que la vente.");
    expect(vente({ montantBrutEur: "-100", taxesEur: "5" }).ok).toBe(true);
    expect(vente({ montantBrutEur: "100", taxesEur: "100" }).ok).toBe(true);
  });
  it("montant qui s'arrondit à 0 refusé (S-09)", () => {
    expect(vente({ montantBrutEur: "0,001" }).ok).toBe(false);
  });
  it("part d'aide négative refusée (S-11)", () => {
    const cs = cultures.map((c) => ({ ...c, surfaceHa: 10 }));
    const r = validerAidePac({ montantEur: "100", parts: { recSYNTHESE000001: "200", recSYNTHESE000002: "-100" } }, cs as never);
    expect(!r.ok && r.erreurs.parts?.recSYNTHESE000002).toBe("Une part ne peut pas être négative.");
  });
});

describe("achat sans produit (S-23)", () => {
  const ligne: SaisieLigneBrute = { achatId: "recACHAT000000001", type: "Intrants", famille: "Engrais", libelle: "Ristourne", montant: "50", destination: "Mis en stock", mode: "pct" };
  const valider = (l: SaisieLigneBrute, sansProduit: Map<string, { type?: string; famille?: string }>) =>
    validerAchat({ date: "2026-01-15", fournisseur: "X", totalFacture: "50", lignes: [l] }, { cultures: [], produits: [], sansProduit });
  const produit = (r: ReturnType<typeof validerAchat>) => (r.ok ? undefined : r.erreurs.lignes?.[0]?.produit);
  it("réservé aux lignes déjà sans produit, même famille", () => {
    const enBase = new Map([["recACHAT000000001", { type: "Intrants", famille: "Engrais" }]]);
    expect(produit(valider(ligne, enBase))).toBeUndefined();
    expect(produit(valider({ ...ligne, famille: "Fongicides" }, enBase))).toBeTruthy();
    expect(produit(valider(ligne, new Map()))).toBeTruthy();
  });
});

describe("parcelle (S-12)", () => {
  it("section comparée sans aucun espace", () => {
    const p = [{ id: "a", section: "ZC 22", aVerifier: [] }];
    const s = { lieuDit: "x", nouveauLieuDit: "", section: "zc22", commune: "y", surfacePac: "1", surfaceCadastre: "", proprietaire: "", finDeBail: "" };
    expect(erreursParcelle(s as never, p as never).section).toBeTruthy();
    expect(erreursParcelle(s as never, p as never, "a").section).toBeUndefined();
  });
});

describe("achat modifié entre-temps (C-06)", () => {
  const ligne = { id: "L1", date: "2026-01-15", fournisseur: "X", totalFactureEur: 100, type: "Frais généraux", famille: "MSA", montantProduitEur: 100, libelle: "MSA" };
  const u = (montantEur: number) => [{ achat: "L1", synthese: "S1", montantEur }];
  const depart = empreinteFacture([ligne], u(100), {});
  const essai: AchatEcrit = {
    date: "2026-01-15", fournisseur: "X", numeroFacture: null, totalFactureEur: 200,
    lignes: [{ achatId: "L1", type: "Frais généraux", famille: "MSA", produit: null, libelle: "MSA", quantite: null, montantProduitEur: 200, taxesEur: null, destination: null, usages: [{ syntheseId: "S1", montantEur: 200, mode: "Saisi" }] }],
  } as unknown as AchatEcrit;
  it("inchangé : accepté ; changé par un autre : refusé", () => {
    expect(compatible(depart, depart, [])).toBe(true);
    expect(compatible(depart, empreinteFacture([{ ...ligne, montantProduitEur: 300 }], u(100), {}), [])).toBe(false);
    expect(compatible(depart, empreinteFacture([ligne], u(50), {}), [])).toBe(false);
    expect(compatible(depart, {}, [])).toBe(false);
  });
  it("à moitié écrit par notre essai interrompu : accepté ; par un autre en plus : refusé", () => {
    const moitie = { ...ligne, totalFactureEur: 200, montantProduitEur: 200 };
    expect(compatible(depart, empreinteFacture([moitie], u(100), {}), [essai])).toBe(true);
    expect(compatible(depart, empreinteFacture([moitie], u(200), {}), [essai])).toBe(true);
    expect(compatible(depart, empreinteFacture([{ ...moitie, fournisseur: "Y" }], u(100), {}), [essai])).toBe(false);
  });
});

describe("reprise d'un essai interrompu", () => {
  it("seulement ce qui a été créé depuis le premier essai", () => {
    const t = Date.parse("2026-12-15T10:00:00Z");
    const recent = creeDepuisEssais({ ecouleMs: 60_000 }, t);
    expect(recent({ creeLe: "2026-12-15T09:59:10.000Z" })).toBe(true);
    expect(recent({ creeLe: "2026-12-15T09:50:00.000Z" })).toBe(false);
    expect(recent({})).toBe(false);
  });
});
