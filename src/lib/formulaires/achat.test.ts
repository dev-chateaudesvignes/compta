import { describe, expect, it } from "vitest";
import type { CultureAchat } from "@/lib/calculs/achats";
import { MESSAGES, planLignes, planUsages, validerAchat, type ContexteAchat, type SaisieAchatBrute, type UsageVoulu } from "./achat";

// Cultures 24/25 (surfaces du FARM).
const id = (n: number) => `rec${String(n).padStart(14, "0")}`;
const CULTURES: CultureAchat[] = [
  { syntheseId: id(1), nom: "Blé", couleur: "#C2410C", surfaceHa: 21.58, jachere: false },
  { syntheseId: id(2), nom: "Orge d'hiver", couleur: "#2563EB", surfaceHa: 15.67, jachere: false },
  { syntheseId: id(3), nom: "Colza", couleur: "#CA8A04", surfaceHa: 14.87, jachere: false },
  { syntheseId: id(4), nom: "Maïs", couleur: "#A21CAF", surfaceHa: 6.68, jachere: false },
  { syntheseId: id(5), nom: "Jachère", couleur: "#6B7280", surfaceHa: 5.18, jachere: true },
];
const SANS_JACHERE = CULTURES.filter((c) => !c.jachere).map((c) => c.syntheseId);
const TOUTES = CULTURES.map((c) => c.syntheseId);
const UREE = id(10);
const CTX: ContexteAchat = { cultures: CULTURES, produits: [{ id: UREE, nom: "Urée 46", famille: "Engrais", unite: "kg" }] };

const base = (o: Partial<SaisieAchatBrute> = {}): SaisieAchatBrute => ({
  date: "2026-11-27",
  fournisseur: "Coop",
  totalFacture: "1 000",
  lignes: [{ type: "Intrants", famille: "Engrais", produitId: UREE, quantite: "500", montant: "1000", destination: "Mis en stock" }],
  ...o,
});

describe("validerAchat", () => {
  it("intrant mis en stock : produit du catalogue, pas d'usage", () => {
    const r = validerAchat(base(), CTX);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valeurs).toMatchObject({ date: "2026-11-27", fournisseur: "Coop", numeroFacture: null, totalFactureEur: 1000 });
    expect(r.valeurs.lignes[0]).toMatchObject({ produit: { id: UREE }, libelle: null, quantite: 500, destination: "Mis en stock", usages: null });
  });

  it("vide : date, fournisseur, total, produit, montant en rouge ; bandeau avec le nombre", () => {
    const r = validerAchat({ lignes: [{ type: "Intrants", famille: "Engrais", destination: "Mis en stock" }] }, CTX);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erreurs.entete).toEqual({ date: MESSAGES.date, fournisseur: MESSAGES.fournisseur, totalFacture: MESSAGES.totalFacture });
    expect(r.erreurs.lignes?.[0]).toEqual({ produit: MESSAGES.produit, montant: MESSAGES.montant });
    expect(r.bandeau).toBe("5 erreurs : corrigez les cases en rouge. Les lignes en erreur ont un point rouge.");
  });

  it("total imprimé différent de la somme des lignes : refusé (montant total = produit + taxes)", () => {
    const r = validerAchat(base({ totalFacture: "1000", lignes: [{ ...base().lignes[0], taxes: "20" }] }), CTX);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erreurs.entete?.totalFacture).toBe(MESSAGES.ecart);
    expect(r.bandeau).toContain("(le total des lignes ne correspond pas à la facture)");
    expect(validerAchat(base({ totalFacture: "1020", lignes: [{ ...base().lignes[0], taxes: "20" }] }), CTX).ok).toBe(true);
  });

  it("usage immédiat : prorata des surfaces hors jachère, au centime, reste sur la dernière culture", () => {
    const r = validerAchat(
      base({ totalFacture: "100", lignes: [{ type: "Intrants", famille: "Engrais", produitId: UREE, montant: "100", destination: "Usage immédiat", cochees: SANS_JACHERE }] }),
      CTX,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const u = r.valeurs.lignes[0].usages!;
    expect(u.map((x) => x.montantEur)).toEqual([36.7, 26.65, 25.29, 11.36]);
    expect(u.every((x) => x.mode === "Prorata surfaces")).toBe(true);
  });

  it("frais généraux : libellé libre, une culture saisie → les autres à 0, reste à répartir refusé", () => {
    const ligne = { type: "Frais généraux", famille: "MSA", libelle: "Cotisation", montant: "500", cochees: TOUTES, saisies: { [id(1)]: "200" } };
    const r = validerAchat(base({ totalFacture: "500", lignes: [ligne] }), CTX);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erreurs.lignes?.[0].repartition).toBe("Reste à répartir : 300,00 €");
    const juste = validerAchat(base({ totalFacture: "500", lignes: [{ ...ligne, saisies: { [id(1)]: "200", [id(5)]: "300" } }] }), CTX);
    expect(juste.ok && juste.valeurs.lignes[0].usages).toEqual([
      { syntheseId: id(1), montantEur: 200, mode: "Saisi" },
      { syntheseId: id(5), montantEur: 300, mode: "Saisi" },
    ]);
  });

  it("répartition en % : 100 % exigé", () => {
    const ligne = { type: "Travaux", famille: "Récolte", libelle: "Moisson", montant: "300", cochees: [id(1), id(2)], mode: "pct" as const, saisies: { [id(1)]: "50", [id(2)]: "40" } };
    const r = validerAchat(base({ totalFacture: "300", lignes: [ligne] }), CTX);
    expect(!r.ok && r.erreurs.lignes?.[0].repartition).toBe("Total : 90 % au lieu de 100 %");
    const ok = validerAchat(base({ totalFacture: "300", lignes: [{ ...ligne, saisies: { [id(1)]: "50", [id(2)]: "50" } }] }), CTX);
    expect(ok.ok && ok.valeurs.lignes[0].usages?.map((u) => u.montantEur)).toEqual([150, 150]);
  });

  it("avoir négatif accepté ; Bonus TSA sans répartition", () => {
    const r = validerAchat(
      base({ totalFacture: "-50", lignes: [{ type: "Travaux", famille: "Bonus TSA", libelle: "Bonus", montant: "-50" }] }),
      CTX,
    );
    expect(r.ok && r.valeurs.lignes[0]).toMatchObject({ montantProduitEur: -50, usages: null, destination: null, taxesEur: null });
  });

  it("nouveau produit : créé à l'enregistrement, sauf s'il existe déjà sous ce nom (sans accents ni majuscules)", () => {
    const l = { type: "Intrants", famille: "Engrais", montant: "10", destination: "Mis en stock" };
    const r = validerAchat(base({ totalFacture: "10", lignes: [{ ...l, nouveauProduit: " Super engrais " }] }), CTX);
    expect(r.ok && r.valeurs.lignes[0].produit).toEqual({ nouveau: "Super engrais", unite: "kg" });
    const r2 = validerAchat(base({ totalFacture: "10", lignes: [{ ...l, nouveauProduit: "uree 46" }] }), CTX);
    expect(r2.ok && r2.valeurs.lignes[0].produit).toEqual({ id: UREE });
  });

  it("produit d'une autre famille, nombre illisible, date impossible, destination manquante : refusés", () => {
    const r = validerAchat(
      base({ date: "2026-02-30", lignes: [{ type: "Intrants", famille: "Fongicides", produitId: UREE, quantite: "abc", montant: "1000" }] }),
      CTX,
    );
    expect(!r.ok && r.erreurs.entete?.date).toBe(MESSAGES.dateInvalide);
    expect(!r.ok && r.erreurs.lignes?.[0]).toEqual({ produit: MESSAGES.produit, quantite: MESSAGES.illisible, destination: MESSAGES.destination });
  });

  it("ligne d'intrant enregistrée sans produit (historique) : garde son libellé ; nouvelle ligne : produit exigé", () => {
    const l = { type: "Intrants", famille: "Engrais", libelle: "Ristourne Basammon", montant: "-10", destination: "Mis en stock" };
    const r = validerAchat(base({ totalFacture: "-10", lignes: [{ ...l, achatId: id(21) }] }), CTX);
    expect(r.ok && r.valeurs.lignes[0]).toMatchObject({ produit: null, libelle: "Ristourne Basammon" });
    expect(validerAchat(base({ totalFacture: "-10", lignes: [l] }), CTX).ok).toBe(false);
  });

  it("« Hors culture » gardé pour une ligne enregistrée, refusé pour une nouvelle ligne", () => {
    const l = { type: "Intrants", famille: "Hors culture", libelle: "Gasoil maison", montant: "10", destination: "Mis en stock" };
    expect(validerAchat(base({ totalFacture: "10", lignes: [{ ...l, achatId: id(20) }] }), CTX).ok).toBe(true);
    const r = validerAchat(base({ totalFacture: "10", lignes: [l] }), CTX);
    expect(!r.ok && r.erreurs.lignes?.[0].famille).toBe(MESSAGES.famille);
  });
});

describe("planLignes", () => {
  it("garde les lignes connues, crée les nouvelles, supprime celles retirées, signale les disparues", () => {
    const p = planLignes([{ id: id(1) }, { id: id(2) }], [{ achatId: id(1) }, { achatId: null }, { achatId: id(9) }]);
    expect(p).toEqual({ creer: [1], garder: [0], supprimer: [id(2)], disparues: [id(9)] });
  });
  it("rejeu après coupure : les lignes créées par l'essai interrompu sont remplacées, pas doublées", () => {
    const p = planLignes([{ id: id(7) }], [{ achatId: null }]);
    expect(p).toEqual({ creer: [0], garder: [], supprimer: [id(7)], disparues: [] });
  });
});

describe("planUsages", () => {
  const v = (s: number, montantEur: number): UsageVoulu => ({ syntheseId: id(s), montantEur, mode: "Saisi", sorte: "Frais généraux", famille: "MSA", date: "2026-11-27" });
  const ex = (n: number, s: number | undefined, montantEur: number) => ({ id: id(n), syntheseId: s ? id(s) : undefined, montantEur, mode: "Saisi", sorte: "Frais généraux", famille: "MSA", date: "2026-11-27" });

  it("crée, met à jour ce qui change, supprime doublons et cultures retirées ; ne touche pas au hors campagne", () => {
    const p = planUsages([ex(11, 1, 100), ex(12, 1, 100), ex(13, 2, 50), ex(14, 3, 10), ex(15, undefined, 5), ex(16, 9, 1)], [v(1, 100), v(2, 60), v(4, 40)], new Set([id(16)]));
    expect(p.creer).toEqual([v(4, 40)]);
    expect(p.modifier).toEqual([{ id: id(13), usage: v(2, 60) }]);
    expect(p.supprimer.sort()).toEqual([id(12), id(14), id(15)].sort());
  });
  it("plus de répartition (mis en stock) : tous les usages supprimés ; rejouer ne change plus rien", () => {
    expect(planUsages([ex(11, 1, 100)], null).supprimer).toEqual([id(11)]);
    expect(planUsages([ex(11, 1, 100)], [v(1, 100)])).toEqual({ creer: [], modifier: [], supprimer: [] });
  });
});
