/**
 * Assistant « Nouvelle campagne » (maquette NouvelleCampagne.dc.html) : contrôles et plans d'écriture.
 * TypeScript pur, partagé par le navigateur et le serveur. Décisions : 27/11 « Nouvelle campagne, formulaires Admin »,
 * 15/12 « Assistant Nouvelle campagne ».
 */
import { z } from "zod";
import { lireNombreFr, surfaceProposee, type ChampCalc, type ParcelleCalc } from "@/lib/calculs/admin";
import { messagePoint } from "@/lib/calculs/livraisons";
import { normaliser } from "@/lib/calculs/recherche";
import { valeurReport, type PropositionReport } from "@/lib/calculs/stock";

// ---------- Quelle campagne préparer ? ----------

type CampagneCalc = {
  id: string;
  nom?: string;
  statut?: string;
  anneeDeRecolte?: number;
  synthese: readonly string[];
  achats: readonly string[];
  stockProduit: readonly string[];
};

/** Campagne commencée : elle a ses cultures et ses achats ou son stock, et n'est pas « À venir » (en préparation). */
const commencee = (c: CampagneCalc) =>
  c.statut !== "À venir" && c.synthese.length > 0 && (c.stockProduit.length > 0 || c.achats.length > 0);

/**
 * Campagne à préparer = celle qui suit la dernière campagne commencée. Elle peut déjà exister (créée à la main, ou
 * assistant interrompu) : elle est alors complétée, jamais créée une deuxième fois.
 */
export function campagneAPreparer<C extends CampagneCalc>(toutes: readonly C[]): { precedente: C; annee: number; nom: string; existante?: C } | null {
  const precedente = toutes
    .filter((c) => commencee(c) && c.anneeDeRecolte !== undefined)
    .sort((a, b) => b.anneeDeRecolte! - a.anneeDeRecolte!)[0];
  if (!precedente) return null;
  const annee = precedente.anneeDeRecolte! + 1;
  return { precedente, annee, nom: `${annee - 1} / ${annee}`, existante: toutes.find((c) => c.anneeDeRecolte === annee) };
}

/** « 2728 » : préfixe des clés de la récolte 2028. */
const aann = (annee: number) => `${String((annee - 1) % 100).padStart(2, "0")}${String(annee % 100).padStart(2, "0")}`;

// ---------- Étape 1 : champs ----------

/** Une ligne du tableau des champs (état du navigateur, envoyé tel quel au serveur). */
export const ligneChampSchema = z.strictObject({
  cle: z.string().max(40),
  /** Ajouté dans l'assistant : le nom se tape. */
  nouveau: z.boolean(),
  nom: z.string().max(100),
  repris: z.boolean(),
  parcelles: z.array(z.string().regex(/^rec[A-Za-z0-9]{14}$/)).max(60),
  /** Surface tapée ; "" = surface proposée. */
  surface: z.string().max(30),
});
export type LigneChampSaisie = z.infer<typeof ligneChampSchema>;

/** Ce que la base connaît d'une ligne : surface et parcelles de départ, déjà dans la nouvelle campagne ou non. */
export type SourceChamp = { cle: string; nom: string; parcelles: readonly string[]; surfaceHa: number | null; dejaCree: boolean };

const memeNom = (a: string, b: string) => normaliser(a.trim()) === normaliser(b.trim());
const memesParcelles = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join();

/** Champs proposés : ceux de la campagne précédente, et ceux déjà créés dans la nouvelle (leurs valeurs priment). */
export function sourcesChamps(precedents: readonly ChampCalc[], dejaCrees: readonly ChampCalc[]): SourceChamp[] {
  const source = (c: ChampCalc, dejaCree: boolean): SourceChamp => ({
    cle: c.id,
    nom: c.nom?.trim() ?? "",
    parcelles: [...(c.parcelles ?? [])],
    surfaceHa: c.surfacePacHa !== undefined && c.surfacePacHa > 0 ? c.surfacePacHa : null,
    dejaCree,
  });
  return [
    ...dejaCrees.map((c) => source(c, true)),
    ...precedents.filter((p) => !dejaCrees.some((c) => memeNom(c.nom ?? "", p.nom ?? ""))).map((c) => source(c, false)),
  ].sort((a, b) => (b.surfaceHa ?? 0) - (a.surfaceHa ?? 0) || a.nom.localeCompare(b.nom, "fr"));
}

/**
 * Départ. Nouvelle campagne : tous les champs de l'année précédente sont repris. Campagne qui a déjà des champs :
 * seuls les siens sont cochés.
 */
export function lignesDeDepart(sources: readonly SourceChamp[]): LigneChampSaisie[] {
  const enPreparation = sources.some((s) => s.dejaCree);
  return sources.map((s) => ({
    cle: s.cle,
    nouveau: false,
    nom: s.nom,
    repris: enPreparation ? s.dejaCree : true,
    parcelles: [...s.parcelles],
    surface: "",
  }));
}

/** Contexte « partage des parcelles » entre les champs repris, pour les calculs de l'écran Admin. */
export function contexteChamp(lignes: readonly LigneChampSaisie[], parcelles: readonly ParcelleCalc[], cle: string) {
  const champs: ChampCalc[] = lignes
    .filter((l) => l.repris)
    .map((l) => ({ id: l.cle, nom: l.nom, campagne: "nouvelle", parcelles: l.parcelles, aVerifier: [] }));
  return { parcelles, champs, campagneId: "nouvelle", champId: cle };
}

/** Surface proposée en gris : celle de départ, ou la somme des parcelles si elles ont changé. */
export function surfaceGrise(l: LigneChampSaisie, lignes: readonly LigneChampSaisie[], sources: readonly SourceChamp[], parcelles: readonly ParcelleCalc[]): number | null {
  const s = sources.find((x) => x.cle === l.cle);
  if (s && s.surfaceHa !== null && memesParcelles(s.parcelles, l.parcelles)) return s.surfaceHa;
  return surfaceProposee(contexteChamp(lignes, parcelles, l.cle), l.parcelles);
}

export const surfaceDeLaLigne = (l: LigneChampSaisie, grise: number | null) => (l.surface.trim() ? lireNombreFr(l.surface) : grise);

export type ChampVoulu = { nom: string; parcelles: string[]; surfacePacHa: number };
export type ErreursChamps = Record<string, { nom?: string; surface?: string }>;

const pluriel = (n: number) => `${n} ${n > 1 ? "cases sont" : "case est"} à corriger.`;

export function validerChamps(
  lignes: readonly LigneChampSaisie[],
  sources: readonly SourceChamp[],
  parcelles: readonly ParcelleCalc[],
): { ok: true; champs: ChampVoulu[] } | { ok: false; erreurs: ErreursChamps; bandeau: string } {
  // Un champ déjà créé dans la campagne reste toujours repris (il se supprime dans Admin).
  const repris = lignes
    .filter((l) => l.repris || sources.some((s) => s.cle === l.cle && s.dejaCree))
    .map((l) => ({ ...l, repris: true }));
  if (!repris.length) return { ok: false, erreurs: {}, bandeau: "Reprenez au moins un champ." };
  const erreurs: ErreursChamps = {};
  const champs = repris.map((l): ChampVoulu => {
    const e: ErreursChamps[string] = {};
    const nom = l.nouveau ? l.nom.trim() : (sources.find((s) => s.cle === l.cle)?.nom ?? l.nom.trim());
    if (!nom) e.nom = "Indiquez le nom du champ.";
    else if (repris.some((x) => x.cle !== l.cle && memeNom(x.nom, nom))) e.nom = "Un champ porte déjà ce nom.";
    const surface = surfaceDeLaLigne(l, surfaceGrise(l, repris, sources, parcelles));
    if (surface === null || !(surface >= 0.00005)) e.surface = messagePoint(l.surface) ?? "La surface ne peut pas être à 0.";
    if (e.nom || e.surface) erreurs[l.cle] = e;
    return { nom, parcelles: l.parcelles, surfacePacHa: Math.round((surface ?? 0) * 10000) / 10000 };
  });
  const n = Object.values(erreurs).reduce((a, e) => a + Object.keys(e).length, 0);
  return n ? { ok: false, erreurs, bandeau: pluriel(n) } : { ok: true, champs };
}

/** Champs à créer ou à modifier ; un champ du même nom déjà dans la campagne n'est jamais créé deux fois. */
export function planChamps(existants: readonly ChampCalc[], voulus: readonly ChampVoulu[]) {
  const creer: ChampVoulu[] = [];
  const modifier: { id: string; champ: ChampVoulu }[] = [];
  for (const v of voulus) {
    const e = existants.find((c) => memeNom(c.nom ?? "", v.nom));
    if (!e) creer.push(v);
    else if (!memesParcelles(e.parcelles ?? [], v.parcelles) || e.surfacePacHa !== v.surfacePacHa) modifier.push({ id: e.id, champ: v });
  }
  return { creer, modifier };
}

// ---------- Étape 2 : cultures ----------

export type CultureProposee = { id: string; nom: string; couleur: string; cochee: boolean; /** Déjà dans la campagne : ne se décoche pas. */ verrouillee: boolean };

/** Cultures affichées (et celles déjà utilisées) ; cochées = celles de la campagne si elle en a, sinon de la précédente. */
export function culturesProposees(
  cultures: readonly { id: string; nom?: string; couleur?: string; ordre?: number; affichee?: boolean }[],
  precedentes: ReadonlySet<string>,
  dejaUtilisees: ReadonlySet<string>,
): CultureProposee[] {
  const depart = dejaUtilisees.size ? dejaUtilisees : precedentes;
  return cultures
    .filter((c) => c.nom?.trim() && (c.affichee || depart.has(c.id)))
    .sort((a, b) => (a.ordre ?? Infinity) - (b.ordre ?? Infinity) || a.nom!.localeCompare(b.nom!, "fr"))
    .map((c) => ({ id: c.id, nom: c.nom!.trim(), couleur: c.couleur ?? "#6B7280", cochee: depart.has(c.id), verrouillee: dejaUtilisees.has(c.id) }));
}

export const ERREUR_CULTURES = "Choisissez au moins une culture.";

// ---------- Étape 3 : report de stock ----------

export type ReportVoulu = { produitId: string; nom: string; famille: string | null; quantite: number; valeurEur: number };

const auMillieme = (x: number) => Math.round(x * 1000) / 1000;

/** Quantité retenue : tapée, sinon proposée ; null = illisible ou négative. */
export function quantiteReportee(p: Pick<PropositionReport, "quantite">, saisie: string | undefined): number | null {
  if (!saisie?.trim()) return p.quantite;
  const q = lireNombreFr(saisie);
  return q === null || q < 0 ? null : auMillieme(q);
}

/** `saisies` : Stock produit (N-1) → quantité tapée. Un produit à 0 n'est pas reporté. */
export function validerReport(
  propositions: readonly PropositionReport[],
  saisies: Readonly<Record<string, string>>,
): { ok: true; reports: ReportVoulu[] } | { ok: false; erreurs: Record<string, string>; bandeau: string } {
  const erreurs: Record<string, string> = {};
  const parProduit = new Map<string, ReportVoulu>();
  for (const p of propositions) {
    const q = quantiteReportee(p, saisies[p.stockProduitId]);
    if (q === null) {
      erreurs[p.stockProduitId] = messagePoint(saisies[p.stockProduitId]) ?? "Indiquez une quantité (0 si rien ne reste).";
      continue;
    }
    if (q === 0) continue;
    const valeur = valeurReport(p, q);
    if (valeur === null) {
      erreurs[p.stockProduitId] = "Le prix de ce produit est à vérifier.";
      continue;
    }
    const deja = parProduit.get(p.produitId);
    parProduit.set(p.produitId, {
      produitId: p.produitId,
      nom: p.nom.valeur ?? "",
      famille: p.famille,
      quantite: auMillieme((deja?.quantite ?? 0) + q),
      valeurEur: Math.round(((deja?.valeurEur ?? 0) + valeur) * 100) / 100,
    });
  }
  const n = Object.keys(erreurs).length;
  return n ? { ok: false, erreurs, bandeau: pluriel(n) } : { ok: true, reports: [...parProduit.values()] };
}

type LigneReport = { id: string; cleFacture?: string; stockProduit?: string; quantite?: number; montantProduitEur?: number };

/**
 * Lignes « Report stock » de la nouvelle campagne : une par produit, clé `AANN-R01`… Un essai interrompu est repris :
 * ligne existante gardée ou corrigée, ligne en trop retirée.
 */
export function planReport(annee: number, existantes: readonly LigneReport[], voulus: readonly (ReportVoulu & { stockProduitId: string })[]) {
  const prefixe = `${aann(annee)}-R`;
  let n = Math.max(0, ...existantes.map((l) => (l.cleFacture?.startsWith(prefixe) ? Number(l.cleFacture.slice(prefixe.length)) || 0 : 0)));
  const gardees = new Set<string>();
  const creer: ((typeof voulus)[number] & { cle: string })[] = [];
  const modifier: { id: string; report: (typeof voulus)[number] }[] = [];
  for (const v of voulus) {
    const e = existantes.find((l) => l.stockProduit === v.stockProduitId);
    if (!e) creer.push({ ...v, cle: `${prefixe}${String(++n).padStart(2, "0")}` });
    else {
      gardees.add(e.id);
      if (e.quantite !== v.quantite || e.montantProduitEur !== v.valeurEur) modifier.push({ id: e.id, report: v });
    }
  }
  // Une ligne sans produit (coût reporté à la main) n'est pas touchée.
  return { creer, modifier, supprimer: existantes.filter((l) => l.stockProduit && !gardees.has(l.id)).map((l) => l.id) };
}

type AchatCloture = { id: string; date?: string; type?: string; destination?: string; stockProduit?: string; stockAu3006Qte?: number; stockAu3006Eur?: number };

/**
 * Clôture de la campagne précédente : `Stock au 30/06` = quantité et valeur reportées, pour que les deux campagnes
 * disent la même chose. Airtable additionne les lignes d'achat : le stock est porté par la dernière ligne mise en
 * stock du produit, les autres sont à 0. Seules les lignes qui changent sont renvoyées.
 */
export function planCloture(
  stocks: readonly { id: string; produit?: string }[],
  achats: readonly AchatCloture[],
  reports: readonly ReportVoulu[],
): { id: string; quantite: number; valeurEur: number }[] {
  const servis = new Set<string>();
  return stocks.flatMap((s) => {
    const lignes = achats.filter((a) => a.stockProduit === s.id);
    const enStock = lignes.filter((a) => a.type === "Report stock" || a.destination !== "Usage immédiat");
    const porteuse = [...(enStock.length ? enStock : lignes)].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "")).at(-1);
    const r = s.produit && porteuse && !servis.has(s.produit) ? reports.find((x) => x.produitId === s.produit) : undefined;
    if (r) servis.add(r.produitId);
    return lignes
      .map((a) => ({ id: a.id, quantite: r && a === porteuse ? r.quantite : 0, valeurEur: r && a === porteuse ? r.valeurEur : 0, a }))
      .filter((x) => (x.a.stockAu3006Qte ?? 0) !== x.quantite || (x.a.stockAu3006Eur ?? 0) !== x.valeurEur)
      .map(({ id, quantite, valeurEur }) => ({ id, quantite, valeurEur }));
  });
}

// ---------- Envoi ----------

export const saisieCampagneSchema = z.strictObject({
  /** Année de récolte affichée : refusée si la campagne à préparer a changé entre-temps. */
  annee: z.number().int(),
  champs: z.array(ligneChampSchema).max(200),
  cultures: z.array(z.string().regex(/^rec[A-Za-z0-9]{14}$/)).max(60),
  quantites: z.record(z.string().max(40), z.string().max(30)),
});
export type SaisieCampagne = z.infer<typeof saisieCampagneSchema>;
