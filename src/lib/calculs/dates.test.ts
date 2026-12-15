import { describe, expect, it } from "vitest";
import { campagneDeLaDate, campagneLogique, dateDansUneCampagne, dateValide, recolteLogique } from "./dates";

const campagnes = [2027, 2026, 2019].map((a) => ({ nom: `${a - 1} / ${a}`, anneeDeRecolte: a, dateDeDebut: `${a - 1}-07-01`, dateDeFin: `${a}-06-30` }));

describe("dates", () => {
  it("date qui n'existe pas refusée", () => {
    expect(dateValide("2026-02-31")).toBe(false);
    expect(dateValide("2025-02-29")).toBe(false);
    expect(dateValide("2024-02-29")).toBe(true);
    expect(dateValide("31/12/2026")).toBe(false);
  });
  it("campagne de la date : bornes comprises ; hors de toute campagne", () => {
    expect(campagneDeLaDate(campagnes, "2026-06-30")?.nom).toBe("2025 / 2026");
    expect(campagneDeLaDate(campagnes, "2026-07-01")?.nom).toBe("2026 / 2027");
    expect(dateDansUneCampagne(campagnes, "2999-01-01")).toBe(false);
    expect(dateDansUneCampagne(campagnes, "2022-01-01")).toBe(false);
  });
  it("dates de la campagne vidées à la main : celles de l'année de récolte", () => {
    expect(dateDansUneCampagne([{ anneeDeRecolte: 2026 }], "2025-10-01")).toBe(true);
    expect(dateDansUneCampagne([{}], "2025-10-01")).toBe(false);
  });
  it("campagne logique de chaque saisie (S-19)", () => {
    // Achats, usages : 01/07 → 30/06.
    expect([recolteLogique("achat", "2026-06-30"), recolteLogique("usage", "2026-07-01")]).toEqual([2026, 2027]);
    // Livraisons : l'année de la date (maïs d'octobre 2026 = récolte 2026).
    expect([recolteLogique("livraison", "2026-10-15"), recolteLogique("livraison", "2026-07-02")]).toEqual([2026, 2026]);
    // Ventes, aides PAC : dernière récolte, à partir de mai.
    expect([recolteLogique("vente", "2026-04-30"), recolteLogique("vente", "2026-05-01"), recolteLogique("vente", "2026-12-15")]).toEqual([2025, 2026, 2026]);
    expect(campagneLogique(campagnes, "achat", "2026-12-15")?.nom).toBe("2026 / 2027");
    expect(campagneLogique(campagnes, "achat", "2030-12-15")).toBeUndefined();
  });
});
