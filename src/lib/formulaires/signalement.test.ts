import { describe, expect, it } from "vitest";
import { PAGE_GENERALE, pageDeLAdresse, validerSignalement } from "./signalement";

describe("signalement", () => {
  it("page proposée d'après l'adresse", () => {
    const attendu = {
      "/": "Synthèse (compte réel)",
      "/previsionnel": "Compte d'exploitation prévisionnel",
      "/historique": "Historique",
      "/ventes/aide-pac/PAC-2026-1/modifier": "Modifier une aide PAC",
      "/ventes/recX/modifier": "Modifier une vente",
      "/achats": "Liste des achats et stock",
      "/admin/champs/nouveau": "Nouveau champ ou modifier un champ",
      "/inconnue": PAGE_GENERALE,
    };
    for (const [chemin, page] of Object.entries(attendu)) expect(pageDeLAdresse(chemin), chemin).toBe(page);
  });
  it("type en tête du message ; page inconnue = général ; vide refusé", () => {
    const s = { type: "chiffre" as const, page: "bricolée", texte: " Total faux ", adresse: "/", ecran: "1 × 1" };
    const t = { base: "Farm TEST", navigateur: "x" };
    expect(validerSignalement(s, t)).toMatchObject({ ok: true, message: "[CHIFFRE À VÉRIFIER] Total faux", contexte: PAGE_GENERALE });
    expect(validerSignalement({ ...s, type: null, texte: " " }, t)).toEqual({ ok: false, erreurs: { type: "Choisissez une réponse.", texte: "Écrivez votre message." } });
  });
});
