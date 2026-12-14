import { describe, expect, it } from "vitest";
import type { CultureAchat } from "@/lib/calculs/achats";
import type { AchatStockCalc, StockProduitCalc, UsageStockCalc } from "@/lib/calculs/stock";
import {
  calculerUsage,
  MESSAGE_CLOSE,
  montantsRevalorises,
  planSortie,
  validerUsage,
  type ContexteUsage,
  type SaisieUsageBrute,
} from "./usage";

// Exemple de Guillaume (mail du 14/12) : 100 kg à 200 €, sortie de 50 kg, 100 kg à 300 €, sortie de 50 kg = 133,33 €.
const stock: StockProduitCalc = { id: "s1", nomProduit: "Urée", famille: "Engrais", unite: "kg", achats: ["a1", "a2"], usages: ["u1"], aVerifier: [] };
const achat = (id: string, date: string, quantite: number, montant: number): AchatStockCalc => ({
  id, date, type: "Intrants", destination: "Mis en stock", stockProduit: "s1", quantite, montantProduitEur: montant, aVerifier: [],
});
const achats = [achat("a1", "2025-09-01", 100, 200), achat("a2", "2025-10-01", 100, 300)];
const usages: UsageStockCalc[] = [
  { id: "u1", date: "2025-09-15", stockProduit: "s1", numeroSortie: "S-2026-0001", quantite: 50, montantEur: 100, aVerifier: [] },
];
const cultures: CultureAchat[] = [
  { syntheseId: "ble", nom: "Blé", couleur: "#C2410C", surfaceHa: 21.58, jachere: false },
  { syntheseId: "orge", nom: "Orge d'hiver", couleur: "#2563EB", surfaceHa: 15.67, jachere: false },
];
const ctx: ContexteUsage = { stocks: [stock], achats, usages, cultures, campagne: { nom: "2025 / 2026", statut: "En cours" }, remplace: null };
const saisie = (o: Partial<SaisieUsageBrute> = {}): SaisieUsageBrute => ({
  date: "2025-11-01", stockProduitId: "s1", quantite: "50", mode: "pct", cochees: ["ble", "orge"], saisies: {}, ...o,
});

describe("calculerUsage", () => {
  it("valeur au prix moyen pondéré glissant (exemple de Guillaume)", () => {
    const c = calculerUsage(saisie(), ctx);
    expect(c.simulation?.disponibleQte).toBe(150);
    expect(c.simulation?.valeurEur).toBe(133.33);
    // Prorata des surfaces, % entiers : 58 % / 42 %.
    expect(c.repartition.parts.map((p) => p.quantite)).toEqual([29, 21]);
    expect(c.repartition.parts.map((p) => p.montantEur)).toEqual([77.33, 56]);
    expect(c.repartition.message).toBe("✓ Tout est réparti");
  });

  it("sortie datée dans le passé : disponible = ce qui ne fait manquer aucune sortie suivante", () => {
    const c = calculerUsage(saisie({ date: "2025-09-10" }), ctx);
    expect(c.simulation?.disponibleQte).toBe(50);
    expect(c.simulation?.valeurEur).toBe(100);
  });

  it("modifier : la sortie remplacée retourne au disponible", () => {
    const c = calculerUsage(saisie({ date: "2025-09-15" }), { ...ctx, remplace: "S-2026-0001" });
    expect(c.simulation?.disponibleQte).toBe(100);
  });

  it("une part illisible : la répartition est en erreur", () => {
    const c = calculerUsage(saisie({ saisies: { ble: "abc" } }), ctx);
    expect(c.repartition.erreur).not.toBeNull();
  });
});

describe("validerUsage", () => {
  it("vide : 3 erreurs (la répartition ne compte qu’avec une quantité)", () => {
    const r = validerUsage({ date: "", stockProduitId: null, quantite: "", mode: "pct", cochees: [], saisies: {} }, ctx);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erreurs).toEqual({
      date: "Indiquez la date.",
      produit: "Choisissez un produit en stock.",
      quantite: "La quantité ne peut pas être vide ou à 0.",
    });
    expect(r.bandeau).toBe("3 erreurs : corrigez les cases en rouge.");
  });

  it("quantité au-delà du disponible à la date", () => {
    const r = validerUsage(saisie({ quantite: "160" }), ctx);
    expect(!r.ok && r.erreurs.quantite).toBe("Il n’y a que 150 kg en stock.");
  });

  it("quantité négative refusée", () => {
    const r = validerUsage(saisie({ quantite: "-5" }), ctx);
    expect(!r.ok && r.erreurs.quantite).toBe("La quantité ne peut pas être vide ou à 0.");
  });

  it("répartition qui ne tombe pas juste", () => {
    const r = validerUsage(saisie({ saisies: { ble: "50", orge: "40" } }), ctx);
    expect(!r.ok && r.erreurs.repartition).toBe("Total : 90 % au lieu de 100 %");
    expect(!r.ok && r.bandeau).toBe("1 erreur : corrigez les cases en rouge (la répartition par culture ne tombe pas juste).");
  });

  it("campagne terminée : refusé", () => {
    const r = validerUsage(saisie(), { ...ctx, campagne: { statut: "Terminée" } });
    expect(!r.ok && r.bandeau).toBe(MESSAGE_CLOSE);
  });

  it("valide : une part par culture, mode Saisi pour une valeur tapée", () => {
    const r = validerUsage(saisie({ mode: "qte", saisies: { ble: "50" } }), ctx);
    expect(r).toEqual({
      ok: true,
      valeurs: {
        date: "2025-11-01", stockProduitId: "s1", famille: "Engrais", quantite: 50, valeurEur: 133.33,
        parts: [{ syntheseId: "ble", quantite: 50, montantEur: 133.33, mode: "Saisi" }],
      },
    });
  });
});

describe("planSortie", () => {
  const voulu = {
    date: "2025-11-01", stockProduitId: "s1", famille: "Engrais", quantite: 50, valeurEur: 133.33,
    parts: [
      { syntheseId: "ble", quantite: 29, montantEur: 77.33, mode: "Prorata surfaces" as const },
      { syntheseId: "orge", quantite: 21, montantEur: 56, mode: "Prorata surfaces" as const },
    ],
  };
  it("nouvelle sortie : tout est créé", () => {
    expect(planSortie([], voulu)).toEqual({ creer: voulu.parts, modifier: [], supprimer: [] });
  });
  it("rejouée à l'identique : rien n'est écrit", () => {
    const existants = voulu.parts.map((p, i) => ({
      id: `u${i}`, syntheseId: p.syntheseId, quantite: p.quantite, montantEur: p.montantEur, date: voulu.date, mode: p.mode, stockProduitId: "s1", famille: "Engrais",
    }));
    expect(planSortie(existants, voulu)).toEqual({ creer: [], modifier: [], supprimer: [] });
  });
  it("culture retirée et doublon supprimés, culture changée modifiée", () => {
    const p = planSortie(
      [
        { id: "u1", syntheseId: "ble", quantite: 50, montantEur: 133.33, date: voulu.date, mode: "Saisi", stockProduitId: "s1", famille: "Engrais" },
        { id: "u2", syntheseId: "ble", quantite: 1, montantEur: 1 },
        { id: "u3", syntheseId: "colza", quantite: 1, montantEur: 1 },
      ],
      voulu,
    );
    expect(p).toEqual({ creer: [voulu.parts[1]], modifier: [{ id: "u1", part: voulu.parts[0] }], supprimer: ["u2", "u3"] });
  });
});

describe("montantsRevalorises", () => {
  it("chaque culture garde sa quantité, reste des centimes sur la dernière", () => {
    expect(
      montantsRevalorises(
        [
          { id: "u1", quantite: 25, montantEur: 50 },
          { id: "u2", quantite: 25, montantEur: 50 },
          { id: "u3", quantite: 25, montantEur: 50 },
        ],
        100,
      ),
    ).toEqual([
      { id: "u1", montantEur: 33.33 },
      { id: "u2", montantEur: 33.33 },
      { id: "u3", montantEur: 33.34 },
    ]);
  });
  it("montant inchangé : rien ; quantité inconnue : rien", () => {
    expect(montantsRevalorises([{ id: "u1", quantite: 10, montantEur: 20 }], 20)).toEqual([]);
    expect(montantsRevalorises([{ id: "u1", montantEur: 20 }], 30)).toEqual([]);
  });
});
