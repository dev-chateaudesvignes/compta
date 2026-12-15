/**
 * Formulaire Nouvel / Modifier usage (sortie de stock) : contrôles et plans d'écriture. TypeScript pur, partagé par le
 * navigateur (affichage) et le serveur (validation avant écriture).
 *
 * Calculs (PMP glissant, disponible à la date, répartition par culture) : src/lib/calculs/usages.ts et stock.ts.
 * Règles : decisions.md 27/11 « Usages », 10/12 « Prix moyen pondéré glissant » et « Écran Usages », 14/12 « Achat /
 * stock : correction d'un achat passé » et « Formulaire Usage ».
 */
import { z } from "zod";
import type { CultureAchat } from "@/lib/calculs/achats";
import { dateDansUneCampagne, dateValide, MESSAGE_DATE_HORS_CAMPAGNES, type CampagneDatee } from "@/lib/calculs/dates";
import { lireNombreFr, messagePoint } from "@/lib/calculs/livraisons";
import type { AchatStockCalc, CampagneStockCalc, StockProduitCalc, UsageStockCalc } from "@/lib/calculs/stock";
import { estClose } from "@/lib/calculs/stock";
import {
  bandeauErreursUsage,
  erreursUsage,
  MESSAGES_USAGE,
  messageQuantite,
  repartirSortie,
  simulerSortie,
  type RepartitionSortie,
  type SimulationSortie,
} from "@/lib/calculs/usages";

export const MESSAGE_CLOSE = "La campagne est terminée : on ne peut plus y sortir de stock.";

// ---------- Saisie (ce que le navigateur envoie) ----------

export const saisieUsageSchema = z.strictObject({
  date: z.string().max(20),
  stockProduitId: z.string().max(30).nullable(),
  quantite: z.string().max(30),
  mode: z.enum(["pct", "qte"]),
  cochees: z.array(z.string().max(30)).max(20),
  /** Valeurs tapées par culture (% ou quantité selon le mode), texte au format français. */
  saisies: z.record(z.string().max(30), z.string().max(30)),
});
export type SaisieUsageBrute = z.infer<typeof saisieUsageSchema>;

/** Données d'un stock pour le formulaire (sérialisables : envoyées aussi au navigateur). */
export type DonneesStock = {
  stocks: StockProduitCalc[];
  achats: AchatStockCalc[];
  usages: UsageStockCalc[];
};

export type ContexteUsage = DonneesStock & {
  cultures: CultureAchat[];
  campagne: CampagneStockCalc;
  /** N° sortie (ou ID d'usage) modifiée : son produit retourne au disponible avant le contrôle. */
  remplace: string | null;
  /** Une date n'est acceptée que dans une campagne de la base, sauf celle déjà enregistrée (décision du 15/12/2026). */
  campagnes?: readonly CampagneDatee[];
  dateActuelle?: string;
};

const dateIso = (s: string) => (dateValide(s) ? s : null);

/** Saisies texte → nombres (vides retirées ; illisible = NaN, refusé par la répartition). */
export function saisiesEnNombres(saisies: Readonly<Record<string, string>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, t] of Object.entries(saisies)) {
    if (!t.trim()) continue;
    out[id] = lireNombreFr(t) ?? Number.NaN;
  }
  return out;
}

export type CalculUsage = {
  date: string | null;
  stock: StockProduitCalc | null;
  quantite: number | null;
  simulation: SimulationSortie | null;
  repartition: RepartitionSortie;
};

/** Tout ce que l'écran affiche, recalculé à chaque frappe (et par le serveur avant d'écrire). */
export function calculerUsage(s: SaisieUsageBrute, ctx: Omit<ContexteUsage, "campagne">): CalculUsage {
  const date = dateIso(s.date);
  const stock = ctx.stocks.find((x) => x.id === s.stockProduitId) ?? null;
  // Au millième, comme la valeur écrite : 0,0004 compte comme 0.
  const lue = lireNombreFr(s.quantite);
  const quantite = lue === null ? null : Math.round(lue * 1000) / 1000;
  const simulation = stock
    ? simulerSortie({ stock, achats: ctx.achats, usages: ctx.usages, date, quantite, remplace: ctx.remplace })
    : null;
  const saisies = saisiesEnNombres(s.saisies);
  const illisible = Object.values(saisies).some((x) => Number.isNaN(x));
  const repartition = repartirSortie({
    quantite: quantite && quantite > 0 ? quantite : null,
    valeurEur: simulation?.valeurEur ?? null,
    unite: stock?.unite ?? "",
    mode: s.mode,
    cultures: ctx.cultures,
    cochees: s.cochees.filter((id) => ctx.cultures.some((c) => c.syntheseId === id)),
    saisies: illisible ? {} : saisies,
  });
  if (illisible && !repartition.erreur) {
    const point = Object.values(s.saisies).map(messagePoint).find(Boolean);
    return { date, stock, quantite, simulation, repartition: { ...repartition, erreur: "reste", message: point ?? "Une part n'est pas un nombre" } };
  }
  return { date, stock, quantite, simulation, repartition };
}

// ---------- Validation ----------

export type CleUsage = "date" | "produit" | "quantite" | "repartition";
export type ErreursUsage = Partial<Record<CleUsage, string>>;

/** Une ligne d'usage à écrire (une par culture). */
export type PartEcrite = { syntheseId: string; quantite: number; montantEur: number; mode: "Saisi" | "Prorata surfaces" };

export type SortieEcrite = {
  date: string;
  stockProduitId: string;
  famille: string | null;
  quantite: number;
  valeurEur: number;
  parts: PartEcrite[];
};

export type ResultatValidation =
  | { ok: true; valeurs: SortieEcrite }
  | { ok: false; erreurs: ErreursUsage; bandeau: string };

/** Contrôles au clic sur Enregistrer (maquette NouvelUsage) ; mêmes règles à l'écran et sur le serveur. */
export function validerUsage(s: SaisieUsageBrute, ctx: ContexteUsage): ResultatValidation {
  if (estClose(ctx.campagne)) return { ok: false, erreurs: {}, bandeau: MESSAGE_CLOSE };
  const c = calculerUsage(s, ctx);
  const liste = erreursUsage({
    date: c.date,
    stockProduitId: c.stock?.id ?? null,
    quantite: c.quantite,
    erreurQuantite: c.simulation?.erreurQuantite ?? null,
    repartition: c.repartition,
  });
  // Quantité négative ou illisible : « vide ou à 0 » (la maquette n'a qu'un message).
  if (c.quantite !== null && c.quantite < 0 && !liste.includes("quantite")) liste.push("quantite");
  // Une valeur à vérifier : pas d'écriture (prix inconnu).
  const sansPrix = c.stock && c.quantite && c.quantite > 0 && !c.simulation?.erreurQuantite && c.simulation?.valeurEur == null;
  if (sansPrix && !liste.includes("quantite")) liste.push("quantite");
  const horsCampagnes = !!c.date && !!ctx.campagnes && c.date !== ctx.dateActuelle && !dateDansUneCampagne(ctx.campagnes, c.date);
  if (horsCampagnes) liste.unshift("date");

  if (liste.length) {
    const erreurs: ErreursUsage = {};
    for (const k of liste) {
      if (k === "date" && horsCampagnes) erreurs.date = MESSAGE_DATE_HORS_CAMPAGNES;
      else if (k === "date" || k === "produit") erreurs[k] = MESSAGES_USAGE[k];
      else if (k === "quantite")
        erreurs.quantite = sansPrix
          ? "Le prix de ce produit est à vérifier."
          : (messagePoint(s.quantite) ??
            messageQuantite(
              c.quantite && c.quantite > 0 ? (c.simulation?.erreurQuantite ?? null) : "vide",
              c.simulation?.disponibleQte ?? 0,
              c.stock?.unite ?? "",
            ) ?? "La quantité ne peut pas être vide ou à 0.");
      else erreurs.repartition = c.repartition.message;
    }
    return { ok: false, erreurs, bandeau: bandeauErreursUsage(liste)! };
  }
  const r = c.repartition;
  return {
    ok: true,
    valeurs: {
      date: c.date!,
      stockProduitId: c.stock!.id,
      famille: c.stock!.famille ?? null,
      quantite: c.quantite!,
      valeurEur: c.simulation!.valeurEur!,
      parts: r.parts
        .filter((p) => p.cochee && p.quantite !== 0)
        .map((p) => ({ syntheseId: p.syntheseId, quantite: p.quantite, montantEur: p.montantEur ?? 0, mode: p.mode })),
    },
  };
}

// ---------- Plans d'écriture ----------

export type UsageExistant = {
  id: string;
  syntheseId?: string;
  quantite?: number;
  montantEur?: number;
  date?: string;
  mode?: string;
  stockProduitId?: string;
  famille?: string;
};

export type PlanSortie = {
  creer: PartEcrite[];
  modifier: { id: string; part: PartEcrite }[];
  supprimer: string[];
};

const cts = (x: number | undefined) => Math.round((x ?? 0) * 100);
const mil = (x: number | undefined) => Math.round((x ?? 0) * 1000);

/**
 * Usages d'une sortie (un par culture) : existants gardés par culture (le premier ; les doublons et les cultures
 * retirées sont supprimés), écrits seulement si un champ change. Rejouable : relancer avec la base à moitié écrite
 * termine le travail sans doublon.
 */
export function planSortie(existants: readonly UsageExistant[], voulu: SortieEcrite): PlanSortie {
  const plan: PlanSortie = { creer: [], modifier: [], supprimer: [] };
  const parCulture = new Map<string, UsageExistant>();
  for (const u of existants) {
    if (u.syntheseId && !parCulture.has(u.syntheseId)) parCulture.set(u.syntheseId, u);
    else plan.supprimer.push(u.id);
  }
  for (const p of voulu.parts) {
    const u = parCulture.get(p.syntheseId);
    parCulture.delete(p.syntheseId);
    if (!u) {
      plan.creer.push(p);
      continue;
    }
    const change =
      mil(u.quantite) !== mil(p.quantite) ||
      cts(u.montantEur) !== cts(p.montantEur) ||
      u.date !== voulu.date ||
      u.mode !== p.mode ||
      u.stockProduitId !== voulu.stockProduitId ||
      (u.famille ?? null) !== voulu.famille;
    if (change) plan.modifier.push({ id: u.id, part: p });
  }
  plan.supprimer.push(...[...parCulture.values()].map((u) => u.id));
  return plan;
}

/**
 * Nouvelle valeur d'une sortie déjà en base (revalorisation après une correction passée, decisions.md 14/12) :
 * chaque culture garde sa quantité, montant = valeur × quantité ÷ total au centime, le reste sur la dernière ligne.
 * Renvoie les usages dont le montant change ; [] si les quantités sont inconnues.
 */
export function montantsRevalorises(
  usages: readonly { id: string; quantite?: number; montantEur?: number }[],
  valeurEur: number,
): { id: string; montantEur: number }[] {
  const total = usages.reduce((a, u) => a + mil(u.quantite), 0);
  if (!usages.length || total === 0 || usages.some((u) => typeof u.quantite !== "number")) return [];
  const v = cts(valeurEur);
  const montants = usages.map((u) => Math.round((v * mil(u.quantite)) / total));
  montants[montants.length - 1] += v - montants.reduce((a, x) => a + x, 0);
  return usages
    .map((u, i) => ({ id: u.id, montantEur: montants[i] / 100, avant: cts(u.montantEur) }))
    .filter((x) => Math.round(x.montantEur * 100) !== x.avant)
    .map(({ id, montantEur }) => ({ id, montantEur }));
}
