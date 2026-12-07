import { describe, expect, it } from "vitest";
import { toKey } from "./to-key";

describe("toKey", () => {
  it.each([
    ["Surface PAC (ha)", "surfacePacHa"],
    ["Total chiffre d'affaires (€)", "totalChiffreDaffairesEur"],
    ["Stock au 30/06 (qté)", "stockAu3006Qte"],
    ["N° BL", "numeroBl"],
    ["Impuretés (%)", "impuretesPct"],
    ["Synthèse", "synthese"],
    ["Stock produit", "stockProduit"],
  ])("%s → %s", (nom, cle) => expect(toKey(nom)).toBe(cle));
});
