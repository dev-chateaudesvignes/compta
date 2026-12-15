import "server-only";
/**
 * Formulaire Nouvel / Modifier achat : lectures pour l'afficher et écritures dans Airtable.
 * Contrôles et plans d'écriture : src/lib/formulaires/achat.ts (pur).
 *
 * Une facture = les lignes d'Achats de même `Clé facture`. L'écriture se fait en plusieurs requêtes (Airtable n'a
 * pas de transaction) : nouveaux produits → Stock produit → lignes → usages → suppressions. Chaque étape relit la
 * base et ne fait que ce qui manque : relancer la même demande après une coupure termine le travail sans doublon.
 */
import { lire, lireParIds } from "@/lib/airtable/acces";
import {
  creerPlusieursBrut,
  modifierPlusieursBrut,
  supprimerPlusieursBrut,
  type ChampsEcrits,
} from "@/lib/airtable/client";
import { TABLES } from "@/lib/airtable/fields";
import type { Lu } from "@/lib/airtable/lecture";
import type { Campagne } from "@/lib/airtable/schemas";
import { achats as defAchats } from "@/lib/airtable/schemas/achats";
import { produits as defProduits } from "@/lib/airtable/schemas/produits";
import { stockProduit as defStock } from "@/lib/airtable/schemas/stock-produit";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import { usages as defUsages } from "@/lib/airtable/schemas/usages";
import { culturesAchat, prochaineCleFacture, type CultureAchat } from "@/lib/calculs/achats";
import { normaliser } from "@/lib/calculs/recherche";
import {
  achatEcrit,
  estRecId,
  planLignes,
  planUsages,
  produitDuNom,
  SORTE,
  type AchatEcrit,
  type LigneEcrite,
  type ProduitCatalogue,
  type UsageVoulu,
} from "@/lib/formulaires/achat";
import { empreinteFacture, type EmpreinteFacture } from "@/lib/formulaires/empreinte-achat";
import { creeDepuisEssais } from "@/lib/formulaires/essais";
import { assurerUnique } from "./numero-unique";
import { revaloriserStocks } from "./revalorisation";

const FA = TABLES.achats.fields;
const FU = TABLES.usages.fields;
const FP = TABLES.produits.fields;
const FS = TABLES.stockProduit.fields;

export type AchatLu = Lu<typeof defAchats.schema.shape>;
export type UsageLu = Lu<typeof defUsages.schema.shape>;
export type SyntheseLue = Lu<typeof defSynthese.schema.shape>;

export type ContexteFormulaireAchat = {
  synthese: SyntheseLue[];
  cultures: CultureAchat[];
  produits: ProduitCatalogue[];
};

/** Cultures de la campagne et catalogue des produits. */
export async function chargerContexteAchat(campagne: Campagne): Promise<ContexteFormulaireAchat> {
  const [synthese, produits] = await Promise.all([lireParIds(defSynthese, campagne.synthese), lire(defProduits)]);
  return {
    synthese,
    cultures: culturesAchat(synthese),
    produits: produits
      .filter((p) => p.nom)
      .map((p) => ({ id: p.id, nom: p.nom!, famille: p.famille, unite: p.unite }))
      .sort((a, b) => a.nom.localeCompare(b.nom, "fr")),
  };
}

export type FactureLue = {
  cle: string;
  lignes: AchatLu[];
  usages: UsageLu[];
  /** Produit de chaque ligne (par son Stock produit). */
  produitDeLigne: Record<string, string>;
  campagneId?: string;
};

const formuleCle = (cle: string) => `{${FA.cleFacture.id}}=${JSON.stringify(cle)}`;

/** Lignes, usages et produits d'une facture ; une clé « rec… » désigne une ligne sans Clé facture. */
export async function lireFacture(cle: string): Promise<FactureLue> {
  let lignes: AchatLu[];
  if (estRecId(cle)) lignes = (await lireParIds(defAchats, [cle])).filter((a) => !a.cleFacture);
  else if (/^[\w-]{1,40}$/.test(cle)) lignes = await lire(defAchats, formuleCle(cle));
  else lignes = [];
  return completer(cle, lignes);
}

/** Usages et produits des lignes lues. */
async function completer(cle: string, lignes: AchatLu[]): Promise<FactureLue> {
  const [usages, stocks] = await Promise.all([
    lireParIds(defUsages, [...new Set(lignes.flatMap((a) => a.usages))]),
    lireParIds(defStock, [...new Set(lignes.flatMap((a) => (a.stockProduit ? [a.stockProduit] : [])))]),
  ]);
  const produitDuStock = new Map(stocks.map((s) => [s.id, s.produit]));
  const produitDeLigne: Record<string, string> = {};
  for (const a of lignes) {
    const p = a.stockProduit ? produitDuStock.get(a.stockProduit) : undefined;
    if (p) produitDeLigne[a.id] = p;
  }
  return { cle, lignes, usages, produitDeLigne, campagneId: lignes.find((a) => a.campagne)?.campagne };
}

/** Lignes des factures saisies dans l'app pour la campagne (clé `AANN-A…`). */
async function lignesDeLApp(anneeRecolte: number): Promise<AchatLu[]> {
  const aann = `${String((anneeRecolte - 1) % 100).padStart(2, "0")}${String(anneeRecolte % 100).padStart(2, "0")}-A`;
  return lire(defAchats, `LEFT({${FA.cleFacture.id}}, ${aann.length})=${JSON.stringify(aann)}`);
}

/** Clé d'une nouvelle facture de la campagne : `AANN-A001`, `AANN-A002`… (décision du 10/12). */
const cleNouvelleFacture = async (anneeRecolte: number) => prochaineCleFacture(anneeRecolte, await lignesDeLApp(anneeRecolte));

const cts = (x: number | null | undefined) => Math.round((x ?? 0) * 100);

/**
 * Lignes écrites par les essais précédents d'une nouvelle facture (réponse perdue, arrêt en route), reconnues à leurs
 * valeurs et à leur heure de création. Jamais par la clé seule : une autre personne peut avoir reçu la même.
 */
export async function retrouverFacture(anneeRecolte: number, ecouleMs: number, essais: readonly AchatEcrit[]): Promise<FactureLue | undefined> {
  const recente = creeDepuisEssais({ ecouleMs });
  const lignes = (await lignesDeLApp(anneeRecolte)).filter(
    (a) =>
      recente(a) &&
      essais.some(
        (e) =>
          a.date === e.date &&
          (a.fournisseur ?? "") === (e.fournisseur ?? "") &&
          (a.numeroFacture ?? "") === (e.numeroFacture ?? "") &&
          e.lignes.some(
            (l) =>
              a.type === l.type &&
              a.famille === l.famille &&
              (a.quantite ?? null) === l.quantite &&
              cts(a.montantProduitEur) === cts(l.montantProduitEur) &&
              cts(a.taxesEur) === cts(l.taxesEur),
          ),
      ),
  );
  return lignes.length ? completer(lignes[0].cleFacture!, lignes) : undefined;
}

/** État de la facture à l'ouverture du formulaire (pour refuser d'écraser la modification d'un autre). */
export const empreinteDe = (f: FactureLue): EmpreinteFacture => empreinteFacture(f.lignes, f.usages, f.produitDeLigne);

// ---------- Écriture ----------

export class LignesDisparues extends Error {}

/** Produit de chaque ligne de catalogue : existant, ou créé (rejouable : un produit déjà créé est retrouvé par son nom). */
async function resoudreProduits(lignes: readonly LigneEcrite[]): Promise<{ ids: (string | null)[]; noms: Map<string, string> }> {
  const catalogue = (await lire(defProduits)).filter((p) => p.nom).map((p) => ({ id: p.id, nom: p.nom!, famille: p.famille, unite: p.unite }));
  const aCreer = new Map<string, { nom: string; famille: string; unite: string }>();
  for (const l of lignes) {
    if (!l.produit || "id" in l.produit) continue;
    if (produitDuNom(catalogue, l.famille, l.produit.nouveau)) continue;
    // Même comparaison que `produitDuNom` : accents et majuscules ignorés.
    aCreer.set(`${l.famille}|${normaliser(l.produit.nouveau.trim())}`, { nom: l.produit.nouveau, famille: l.famille, unite: l.produit.unite });
  }
  const crees = await creerPlusieursBrut(
    "produits",
    [...aCreer.values()].map((p) => ({ [FP.nom.id]: p.nom, [FP.famille.id]: p.famille, [FP.unite.id]: p.unite })),
  );
  [...aCreer.values()].forEach((p, i) => catalogue.push({ id: crees[i], nom: p.nom, famille: p.famille as never, unite: p.unite as never }));
  const noms = new Map(catalogue.map((p) => [p.id, p.nom]));
  const ids = lignes.map((l) => {
    if (!l.produit) return null;
    if ("id" in l.produit) return l.produit.id;
    return produitDuNom(catalogue, l.famille, l.produit.nouveau)?.id ?? null;
  });
  return { ids, noms };
}

/** Stock produit (produit × campagne) de chaque produit, créé s'il manque (clé « Produit-Année »). */
async function resoudreStocks(campagne: Campagne, produitIds: readonly (string | null)[], noms: Map<string, string>): Promise<Map<string, string>> {
  const voulus = [...new Set(produitIds.filter((p): p is string => !!p))];
  const stocks = await lireParIds(defStock, campagne.stockProduit);
  const parProduit = new Map<string, string>();
  for (const s of stocks) if (s.produit && !parProduit.has(s.produit)) parProduit.set(s.produit, s.id);
  const manquants = voulus.filter((p) => !parProduit.has(p));
  // Un Stock produit créé par un essai interrompu n'est pas encore dans `campagne.stockProduit` relu en cache : par clé.
  for (const p of manquants.slice()) {
    const cle = `${noms.get(p) ?? p}-${campagne.anneeDeRecolte}`;
    const [s] = await lire(defStock, `{${FS.cle.id}}=${JSON.stringify(cle)}`);
    if (s && s.produit === p) {
      parProduit.set(p, s.id);
      manquants.splice(manquants.indexOf(p), 1);
    }
  }
  const crees = await creerPlusieursBrut(
    "stockProduit",
    manquants.map((p) => ({
      [FS.cle.id]: `${noms.get(p) ?? p}-${campagne.anneeDeRecolte}`,
      [FS.produit.id]: [p],
      [FS.campagne.id]: [campagne.id],
    })),
  );
  manquants.forEach((p, i) => parProduit.set(p, crees[i]));
  return parProduit;
}

const egal = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Enregistre la facture telle que voulue (`cle` absente = nouvelle : le numéro est donné ici, et changé s'il est pris au
 * même moment par un autre), puis revalorise les sorties de stock des produits touchés ; renvoie sa clé et le nombre de
 * sorties revalorisées. `LignesDisparues` : une ligne du formulaire n'est plus
 * dans la facture (supprimée ailleurs).
 */
export async function enregistrerAchat(entree: {
  cle?: string;
  /** Nouvelle facture : lignes écrites par un essai interrompu (`retrouverFacture`). */
  reprise?: FactureLue;
  campagne: Campagne;
  voulu: AchatEcrit;
  /** Fournisseur affiché au départ (Modifier) : s'il n'a pas changé, `Fournisseur` vide n'est pas rempli. */
  fournisseurInitial?: string;
}): Promise<{ cle: string | null; autres: number }> {
  const { campagne, fournisseurInitial } = entree;
  const voulu = achatEcrit.parse(entree.voulu);
  const facture: FactureLue = entree.cle
    ? await lireFacture(entree.cle)
    : (entree.reprise ?? { cle: "", lignes: [], usages: [], produitDeLigne: {} });
  const plan = planLignes(facture.lignes, voulu.lignes);
  if (plan.disparues.length) throw new LignesDisparues();
  // Une ligne sans Clé facture reçoit une clé d'app si la facture en a besoin (plusieurs lignes).
  const sansCle = entree.cle !== undefined && estRecId(entree.cle);
  const numeroter = entree.cle === undefined || (sansCle && voulu.lignes.length > 1);
  let cle = numeroter ? (entree.reprise?.cle ?? (await cleNouvelleFacture(campagne.anneeDeRecolte!))) : sansCle ? null : entree.cle!;

  const { ids: produitIds, noms } = await resoudreProduits(voulu.lignes);
  const stockDuProduit = await resoudreStocks(campagne, produitIds, noms);
  const parId = new Map(facture.lignes.map((a) => [a.id, a]));

  const champsLigne = (l: LigneEcrite, i: number, actuelle?: AchatLu): ChampsEcrits => {
    const produitId = produitIds[i];
    // Ligne de catalogue : libellé = nom du produit, sauf si le produit n'a pas changé (libellé d'import gardé).
    const libelle =
      l.libelle ?? (actuelle && produitId && facture.produitDeLigne[actuelle.id] === produitId && actuelle.libelle ? actuelle.libelle : (noms.get(produitId ?? "") ?? ""));
    const garderFournisseur = actuelle && !actuelle.fournisseur && voulu.fournisseur === fournisseurInitial;
    return {
      [FA.libelle.id]: libelle,
      [FA.cleFacture.id]: cle ?? actuelle?.cleFacture ?? null,
      [FA.campagne.id]: [campagne.id],
      [FA.date.id]: voulu.date,
      ...(garderFournisseur ? {} : { [FA.fournisseur.id]: voulu.fournisseur }),
      [FA.numeroFacture.id]: voulu.numeroFacture,
      [FA.totalFactureEur.id]: voulu.totalFactureEur,
      [FA.type.id]: l.type,
      [FA.famille.id]: l.famille,
      [FA.stockProduit.id]: produitId ? [stockDuProduit.get(produitId)!] : [],
      [FA.quantite.id]: l.quantite,
      [FA.montantProduitEur.id]: l.montantProduitEur,
      [FA.taxesEur.id]: l.taxesEur,
      [FA.destination.id]: l.destination,
    };
  };
  const actuels = (a: AchatLu): ChampsEcrits => ({
    [FA.libelle.id]: a.libelle ?? null,
    [FA.cleFacture.id]: a.cleFacture ?? null,
    [FA.campagne.id]: a.campagne ? [a.campagne] : [],
    [FA.date.id]: a.date ?? null,
    [FA.fournisseur.id]: a.fournisseur ?? null,
    [FA.numeroFacture.id]: a.numeroFacture ?? null,
    [FA.totalFactureEur.id]: a.totalFactureEur ?? null,
    [FA.type.id]: a.type ?? null,
    [FA.famille.id]: a.famille ?? null,
    [FA.stockProduit.id]: a.stockProduit ? [a.stockProduit] : [],
    [FA.quantite.id]: a.quantite ?? null,
    [FA.montantProduitEur.id]: a.montantProduitEur ?? null,
    [FA.taxesEur.id]: a.taxesEur ?? null,
    [FA.destination.id]: a.destination ?? null,
  });

  // 1. Lignes nouvelles, puis lignes modifiées (seuls les champs qui changent).
  const creees = await creerPlusieursBrut("achats", plan.creer.map((i) => champsLigne(voulu.lignes[i], i)));
  const achatIdDe = new Map<number, string>(plan.creer.map((i, k) => [i, creees[k]]));
  const modifs = plan.garder.flatMap((i) => {
    const a = parId.get(voulu.lignes[i].achatId!)!;
    achatIdDe.set(i, a.id);
    const avant = actuels(a);
    const aVerifier = new Set<string>(a.aVerifier.map((x) => FA[x.cle as keyof typeof FA]?.id));
    const champs = Object.fromEntries(
      Object.entries(champsLigne(voulu.lignes[i], i, a)).filter(([id, v]) => aVerifier.has(id) || !egal(avant[id], v)),
    );
    return Object.keys(champs).length ? [{ id: a.id, champs }] : [];
  });
  await modifierPlusieursBrut("achats", modifs);
  if (numeroter) {
    const lignes = [...achatIdDe.values()];
    cle = await assurerUnique({
      numero: cle!,
      miens: new Set([...lignes, ...facture.lignes.map((a) => a.id)]),
      porteurs: (n) => lire(defAchats, formuleCle(n)),
      suivant: () => cleNouvelleFacture(campagne.anneeDeRecolte!),
      renumeroter: (n) => modifierPlusieursBrut("achats", lignes.map((id) => ({ id, champs: { [FA.cleFacture.id]: n } }))),
    });
  }

  // 2. Usages de chaque ligne.
  const cultures = new Set(campagne.synthese);
  const usagesDe = (achatId: string) => facture.usages.filter((u) => u.achat === achatId);
  const creer: ChampsEcrits[] = [];
  const modifier: { id: string; champs: ChampsEcrits }[] = [];
  const supprimer: string[] = [];
  voulu.lignes.forEach((l, i) => {
    const achatId = achatIdDe.get(i)!;
    const existants = usagesDe(achatId);
    const horsCampagne = new Set(existants.filter((u) => u.synthese && !cultures.has(u.synthese)).map((u) => u.id));
    const voulus: UsageVoulu[] | null =
      l.usages?.map((u) => ({ ...u, sorte: SORTE[l.type], famille: l.famille, date: voulu.date })) ?? null;
    // Usage importé sans date : il reste sans date tant que la date de l'achat ne change pas.
    const dateAvant = parId.get(achatId)?.date;
    const p = planUsages(
      existants.map((u) => ({
        id: u.id,
        syntheseId: u.synthese,
        montantEur: u.montantEur,
        mode: u.mode,
        sorte: u.sorte,
        famille: u.famille,
        date: u.date ?? (dateAvant === voulu.date ? voulu.date : undefined),
      })),
      voulus,
      horsCampagne,
    );
    const champsUsage = (u: UsageVoulu): ChampsEcrits => ({
      [FU.achat.id]: [achatId],
      [FU.synthese.id]: [u.syntheseId],
      [FU.sorte.id]: u.sorte,
      [FU.famille.id]: u.famille,
      [FU.date.id]: u.date,
      [FU.montantEur.id]: u.montantEur,
      [FU.mode.id]: u.mode,
    });
    creer.push(...p.creer.map(champsUsage));
    modifier.push(...p.modifier.map((m) => ({ id: m.id, champs: champsUsage(m.usage) })));
    supprimer.push(...p.supprimer);
  });
  await creerPlusieursBrut("usages", creer);
  await modifierPlusieursBrut("usages", modifier);
  await supprimerPlusieursBrut("usages", supprimer);

  // 3. Lignes retirées du formulaire : leurs usages, puis elles-mêmes ; Stock produit devenus vides.
  await supprimerLignes(plan.supprimer, facture);
  const avant = facture.lignes.flatMap((a) => (a.stockProduit ? [a.stockProduit] : []));
  const utilises = new Set(produitIds.flatMap((p) => (p ? [stockDuProduit.get(p)] : [])));
  await nettoyerStocksVides(avant.filter((s) => !utilises.has(s)));
  // 4. Sorties de stock des produits touchés : revalorisées au PMP glissant (decisions.md 14/12).
  return { cle, autres: await revaloriserStocks([...avant, ...utilises]) };
}

async function supprimerLignes(ids: readonly string[], facture: FactureLue): Promise<void> {
  const set = new Set(ids);
  await supprimerPlusieursBrut("usages", facture.usages.filter((u) => u.achat && set.has(u.achat)).map((u) => u.id));
  await supprimerPlusieursBrut("achats", [...set]);
}

/** Supprime les Stock produit qui n'ont plus ni ligne d'achat ni usage (créés pour une ligne modifiée ou supprimée). */
async function nettoyerStocksVides(ids: readonly string[]): Promise<void> {
  const stocks = await lireParIds(defStock, [...new Set(ids)]);
  await supprimerPlusieursBrut("stockProduit", stocks.filter((s) => s.achats.length === 0 && s.usages.length === 0).map((s) => s.id));
}

/** Supprime toute la facture : usages, lignes, Stock produit devenus vides (rejouable). Renvoie le nombre de lignes. */
export async function supprimerAchat(cle: string): Promise<number> {
  const facture = await lireFacture(cle);
  await supprimerLignes(facture.lignes.map((a) => a.id), facture);
  const stocks = facture.lignes.flatMap((a) => (a.stockProduit ? [a.stockProduit] : []));
  await nettoyerStocksVides(stocks);
  await revaloriserStocks(stocks);
  return facture.lignes.length;
}
