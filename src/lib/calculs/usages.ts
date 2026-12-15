/**
 * Écran Usages (maquette Usages.dc.html) et formulaires Nouvel / Modifier usage (NouvelUsage.dc.html,
 * ModifierUsage.dc.html : sortie de stock) : calculs d'affichage. TypeScript pur : ni React ni Airtable.
 * Montants en €, quantités dans l'unité du produit.
 *
 * Un usage (table Usages) = la part d'un coût affectée à UNE culture (lien Synthèse). Une LIGNE d'écran regroupe
 * les usages d'une même origine (schema.md « Calculs côté app ») :
 * - lien Stock produit ou N° sortie → « Sortie de stock » : une ligne par N° sortie (à défaut par usage) ;
 * - sinon lien Achat → « Saisi avec l'achat » : une ligne par ligne d'achat ;
 * - ni l'un ni l'autre (base modifiée à la main) → une ligne par usage, origine « à vérifier ».
 * Une ligne est aussi coupée par Sorte (un achat dont les usages auraient deux sortes donne deux lignes) : les
 * totaux par catégorie et par culture sont alors exactement les rollups de la Synthèse (Total intrants, Total
 * prestations, Total frais généraux = Σ Usages.Montant filtrés sur la Sorte). Le Bonus TSA et la famille « Hors
 * culture » n'ont pas d'usage : ils ne sont pas sur cet écran (comme dans la Synthèse, hors colonnes cultures).
 *
 * API de l'écran :
 * - `construireUsages({ usages, synthese, achats, stocks })` → colonnes cultures, lignes, totaux par catégorie et
 *   par culture, contrôle contre la Synthèse. Entrées : les usages liés aux lignes Synthèse de LA campagne
 *   (`Synthèse.Usages`), les lignes d'achat et les Stock produit qu'ils désignent.
 * - `ongletsUsages(ecran)` → onglets Tous · Intrants · Travaux agricoles · Frais généraux (+ « À vérifier » s'il y
 *   en a), avec « N usages · X € ». `ONGLET_PAR_DEFAUT` = Intrants (maquette).
 * - `listerUsages(ecran, { onglet, recherche, tri })` → titre, « N usages », lignes filtrées et triées, ligne
 *   « Total par culture » (Σ des lignes affichées). `TRIS_USAGES` : options de « Trier par ».
 * - `afficherMontantUsage(cellule)` → « 1 234,56 », « — » (vide ou 0), « à vérifier ».
 * API des formulaires (sortie de stock) :
 * - `produitsEnStock({ stocks, achats, usages, campagne }, recherche)` → liste « Produit en stock » (disponible > 0).
 * - `simulerSortie({ stock, achats, usages, date, quantite, remplace })` → disponible à la date, PMP du moment,
 *   valeur de la sortie (rejeu glissant de stock.ts), erreur de quantité, sorties suivantes dont la valeur change.
 * - `culturesUsage(synthese)` (= `culturesAchat`), aucune cochée par défaut (decisions.md 27/11, ergonomie).
 * - `repartirSortie({ quantite, valeurEur, mode, cultures, cochees, saisies })` → parts par culture (quantité, %,
 *   €), « Montant affecté », contrôle « ✓ Tout est réparti ».
 * - `erreursUsage(saisie)`, `bandeauErreursUsage(erreurs)`, `MESSAGES_USAGE`, `messageQuantite(...)`.
 * - `usagesDeLaSortie(...)` → enregistrements Usages à écrire ; `prochainNumeroSortie(annee, usages)`.
 * - `sortiePourFormulaire(numeroSortie, usages, cultures)` → valeurs de départ de « Modifier l'usage ».
 *
 * Données imparfaites (convention de livraisons.ts) : une valeur « à vérifier » donne `{ valeur: null, aVerifier:
 * true }` et rend « à vérifier » les totaux qui en dépendent. Un lien vide n'est jamais supposé rempli. Rien ne plante.
 */
import { auPlusFortReste } from "./prorata";
import { proposerTextes } from "./recherche";
import {
  A_VERIFIER,
  culturesAchat,
  normaliser,
  type AchatCalc,
  type CultureAchat,
  type SyntheseAchatCalc,
} from "./achats";
import { nombreFr } from "./format";
import {
  dateFr,
  estAVerifier,
  nombre,
  somme,
  type Cellule,
  type ChampsAVerifier,
  type Texte,
} from "./livraisons";
import {
  auCentime,
  erreursSortie,
  mouvementsDuStock,
  recalculerSorties,
  rejouerStock,
  stocksDisponibles,
  type AchatStockCalc,
  type CampagneStockCalc,
  type ErreurSortie,
  type SortieRecalculee,
  type StockProduitCalc,
  type UsageStockCalc,
} from "./stock";

export type { Cellule, Texte };

// ---------- Référentiels ----------

/** Options de `Usages.Sorte`, ordre du compte d'exploitation. */
export const SORTES = [
  "Intrants",
  "Travaux agricoles",
  "Frais généraux",
] as const;
export type Sorte = (typeof SORTES)[number];
export const TOUS = "tous";
/** Onglet de départ de la maquette. */
export const ONGLET_PAR_DEFAUT: Sorte = "Intrants";

export const ORIGINES = {
  achat: "Saisi avec l’achat",
  sortie: "Sortie de stock",
  inconnue: A_VERIFIER,
} as const;
export type Origine = keyof typeof ORIGINES;

/**
 * Campagne d'où vient un report de stock, en court : « 2024 / 2025 » → « 23/24 » (décision du 10/12).
 * Nom illisible → null (l'origine s'affiche alors « Report de stock » sans campagne).
 */
export function campagnePrecedenteCourte(nomCampagne: string | undefined): string | null {
  const m = nomCampagne?.match(/^\s*(\d{4})\s*\/\s*(\d{4})\s*$/);
  if (!m) return null;
  const deux = (a: number) => String(a % 100).padStart(2, "0");
  return `${deux(Number(m[1]) - 1)}/${deux(Number(m[2]) - 1)}`;
}

/** Texte de l'origine d'un usage issu d'une ligne Report stock. */
export function origineReport(nomCampagne: string | undefined): string {
  const prec = campagnePrecedenteCourte(nomCampagne);
  return prec ? `Report de stock ${prec}` : "Report de stock";
}

// ---------- Entrées (mêmes clés que les schémas de lecture) ----------

/** Un usage : schéma `usages`. */
export type UsageCalc = ChampsAVerifier & {
  id: string;
  numero?: number;
  synthese?: string;
  sorte?: string;
  famille?: string;
  montantEur?: number;
  achat?: string;
  stockProduit?: string;
  numeroSortie?: string;
  quantite?: number;
  /** ISO. */
  date?: string;
  mode?: string;
  note?: string;
};

/** Ligne Synthèse (culture × campagne) : schéma `synthese` ; totaux facultatifs (contrôle). */
export type SyntheseUsageCalc = SyntheseAchatCalc & {
  totalIntrants?: number;
  totalPrestations?: number;
  totalFraisGeneraux?: number;
};

// ---------- Outils ----------

const vide: Cellule = { valeur: null, aVerifier: false };
const val = (valeur: number | null): Cellule => ({ valeur, aVerifier: false });
const texte = (valeur: string | null | undefined): Texte => ({
  valeur: valeur || null,
  aVerifier: false,
});
const texteAVerif: Texte = { valeur: null, aVerifier: true };
/** En centimes (entier). */
const cts = (x: number) => Math.round(auCentime(x) * 100);
/** En millièmes (quantités : 3 décimales en base). */
const mil = (x: number) => Math.round(x * 1000);
const quantiteFr = (x: number) =>
  x.toLocaleString("fr-FR", { maximumFractionDigits: 3 });
const euros = (x: number) => nombreFr(x, 2);

// ---------- Écran : colonnes, lignes ----------

export type ColonneCulture = {
  syntheseId: string;
  nom: string;
  couleur: string;
  jachere: boolean;
};

export type LigneUsage = {
  /** Clé de la ligne : `achat:<id>`, `sortie:<N° sortie>`, `usage:<id>` (+ `|<sorte>`). */
  cle: string;
  origine: Origine;
  /** « Saisi avec l’achat », « Report de stock 23/24 », « Sortie de stock », « à vérifier ». */
  origineTexte: string;
  /** Sorte (onglet) ; « à vérifier » si vide, inconnue ou différente entre les usages. */
  sorte: Sorte | typeof A_VERIFIER;
  famille: Texte;
  /** ISO : date de l'achat (saisi avec l'achat), sinon date commune des usages ; null = sans date. */
  date: Texte;
  dateFr: Texte;
  libelle: Texte;
  /** Une cellule par colonne culture (ordre de `EcranUsages.cultures`) ; vide = aucun usage pour la culture. */
  parCulture: Cellule[];
  totalEur: Cellule;
  /** Sortie de stock : quantité totale et unité du produit. */
  quantite: Cellule;
  unite: string;
  achatId: string | null;
  /** Clé de « Modifier l'achat » (Clé facture, sinon ID de la ligne d'achat). */
  cleAchat: string | null;
  numeroSortie: string | null;
  stockProduitId: string | null;
  usages: string[];
  action: {
    /** « achat » : ouvre Modifier l'achat ; « usage » : ouvre Modifier l'usage ; null : pas modifiable ici. */
    modifier: "achat" | "usage" | null;
    libelleModifier: string;
    supprimer: boolean;
    /** Question de la confirmation (maquette). */
    messageSuppression: string;
  };
  aVerifier: boolean;
};

export type TotalCategorie = {
  /** Sorte, « à vérifier » ou « tous ». */
  cle: string;
  libelle: string;
  nbLignes: number;
  parCulture: Cellule[];
  totalEur: Cellule;
};

export type EcartSynthese = {
  syntheseId: string;
  culture: string;
  sorte: Sorte;
  usagesEur: number;
  syntheseEur: number;
};

export type EcranUsages = {
  cultures: ColonneCulture[];
  /** Toutes les lignes, date récente d'abord. */
  lignes: LigneUsage[];
  /** Intrants, Travaux agricoles, Frais généraux (toujours), puis « à vérifier » s'il y en a. */
  categories: TotalCategorie[];
  /** Toutes catégories. */
  tous: TotalCategorie;
  /** Usages reçus mais liés à aucune ligne Synthèse de la campagne : comptés nulle part, à vérifier. */
  usagesHorsCampagne: string[];
  /** Catégorie × culture où Σ usages ≠ rollup Synthèse (si les totaux Synthèse sont fournis). Vide attendu. */
  ecartsSynthese: EcartSynthese[];
};

const estSorte = (s: string | undefined): s is Sorte =>
  (SORTES as readonly string[]).includes(s ?? "");

/** Colonnes : cultures de la campagne (surface > 0) + toute ligne Synthèse qui porte un usage ; ordre `Ordre`. */
function colonnes(
  synthese: readonly SyntheseAchatCalc[],
  usages: readonly UsageCalc[],
): ColonneCulture[] {
  const avecUsage = new Set(usages.map((u) => u.synthese));
  const parSurface = new Set(culturesAchat(synthese).map((c) => c.syntheseId));
  return synthese
    .filter((s) => parSurface.has(s.id) || avecUsage.has(s.id))
    .sort(
      (a, b) =>
        (a.ordre ?? 999) - (b.ordre ?? 999) ||
        (a.nomCulture ?? "").localeCompare(b.nomCulture ?? "", "fr"),
    )
    .map((s) => ({
      syntheseId: s.id,
      nom:
        s.nomCulture && !estAVerifier(s, "nomCulture")
          ? s.nomCulture
          : A_VERIFIER,
      couleur: s.couleur && !estAVerifier(s, "couleur") ? s.couleur : "#6B7280",
      jachere: s.seLivre === false,
    }));
}

/** Valeur commune d'un champ texte des usages ; « à vérifier » si elle diffère. */
function commun(
  us: readonly UsageCalc[],
  cle: "date" | "famille" | "sorte",
): Texte {
  if (us.some((u) => estAVerifier(u, cle))) return texteAVerif;
  const valeurs = new Set(us.map((u) => u[cle] || ""));
  return valeurs.size > 1 ? texteAVerif : texte([...valeurs][0]);
}

function origineDe(u: UsageCalc): { origine: Origine; cle: string } {
  if (u.numeroSortie && !estAVerifier(u, "numeroSortie"))
    return { origine: "sortie", cle: `sortie:${u.numeroSortie}` };
  if (u.stockProduit) return { origine: "sortie", cle: `sortie:${u.id}` };
  if (u.achat) return { origine: "achat", cle: `achat:${u.achat}` };
  return { origine: "inconnue", cle: `usage:${u.id}` };
}

function construireLigne(
  cle: string,
  origine: Origine,
  us: UsageCalc[],
  cultures: readonly ColonneCulture[],
  achats: ReadonlyMap<string, AchatCalc>,
  stocks: ReadonlyMap<string, StockProduitCalc>,
  nomCampagne?: string,
): LigneUsage {
  const premier = us[0];
  const sorteT = commun(us, "sorte");
  const sorte =
    sorteT.valeur && estSorte(sorteT.valeur) ? sorteT.valeur : A_VERIFIER;
  const parCulture = cultures.map((c) => {
    const du = us.filter((u) => u.synthese === c.syntheseId);
    return du.length ? somme(du.map((u) => nombre(u, "montantEur"))) : vide;
  });
  const montants = us.map((u) => nombre(u, "montantEur"));
  const totalEur = somme(montants);
  const achat =
    origine === "achat" && premier.achat
      ? achats.get(premier.achat)
      : undefined;
  const stockId =
    origine === "sortie"
      ? (us.find((u) => u.stockProduit)?.stockProduit ?? null)
      : null;
  const stock = stockId ? stocks.get(stockId) : undefined;
  const numeroSortie =
    origine === "sortie" ? (premier.numeroSortie ?? null) : null;
  const quantite =
    origine === "sortie" ? somme(us.map((u) => nombre(u, "quantite"))) : vide;
  const unite = stock?.unite ?? "";

  // Date : celle de l'achat (les usages importés n'en ont pas), sinon la date commune des usages.
  let date: Texte = commun(us, "date");
  if (origine === "achat") {
    if (!achat) date = date.valeur ? date : texteAVerif;
    else if (estAVerifier(achat, "date")) date = texteAVerif;
    else date = texte(achat.date ?? date.valeur);
  }

  let libelle: Texte;
  if (origine === "achat")
    libelle =
      achat && achat.libelle && !estAVerifier(achat, "libelle")
        ? texte(achat.libelle)
        : texteAVerif;
  else if (origine === "sortie") {
    const nom = stock?.nomProduit;
    libelle =
      nom && quantite.valeur !== null
        ? texte(
            `${nom} — ${quantiteFr(quantite.valeur)}${unite ? ` ${unite}` : ""} sortis du stock`,
          )
        : nom
          ? texte(`${nom} — sortie de stock`)
          : texteAVerif;
  } else
    libelle =
      premier.note && !estAVerifier(premier, "note")
        ? texte(premier.note)
        : texteAVerif;

  const estReport = achat?.type === "Report stock";
  const action: LigneUsage["action"] =
    origine === "sortie"
      ? {
          modifier: numeroSortie && stockId ? "usage" : null,
          libelleModifier: "Modifier",
          supprimer: true,
          messageSuppression:
            "Supprimer cet usage ? Le produit retourne en stock.",
        }
      : origine === "achat" && achat && !estReport
        ? {
            modifier: "achat",
            // Décision du 27/11 : un usage saisi avec un achat se modifie depuis l'achat, sans Supprimer.
            libelleModifier: "Modifier l’achat",
            supprimer: false,
            messageSuppression: "",
          }
        : {
            modifier: null,
            libelleModifier: "",
            supprimer: false,
            messageSuppression: "",
          };

  const aVerifier =
    us.some((u) => u.aVerifier.length > 0) ||
    sorte === A_VERIFIER ||
    origine === "inconnue" ||
    totalEur.aVerifier ||
    libelle.aVerifier ||
    date.aVerifier ||
    montants.some((m) => m.valeur === null) ||
    us.some((u) => !cultures.some((c) => c.syntheseId === u.synthese));

  return {
    cle,
    origine,
    origineTexte: estReport ? origineReport(nomCampagne) : ORIGINES[origine],
    sorte,
    famille: commun(us, "famille"),
    date,
    dateFr: dateFr(date),
    libelle,
    parCulture,
    totalEur,
    quantite,
    unite,
    achatId:
      achat?.id ?? (origine === "achat" ? (premier.achat ?? null) : null),
    cleAchat: achat
      ? achat.cleFacture && !estAVerifier(achat, "cleFacture")
        ? achat.cleFacture
        : achat.id
      : null,
    numeroSortie,
    stockProduitId: stockId,
    usages: us.map((u) => u.id),
    action,
    aVerifier,
  };
}

function totalCategorie(
  cle: string,
  libelle: string,
  lignes: readonly LigneUsage[],
  nbCultures: number,
): TotalCategorie {
  return {
    cle,
    libelle,
    nbLignes: lignes.length,
    parCulture: Array.from({ length: nbCultures }, (_, i) =>
      arrondi(somme(lignes.map((l) => l.parCulture[i]))),
    ),
    totalEur: arrondi(somme(lignes.map((l) => l.totalEur))),
  };
}

/** Somme au centime (évite 0,30000000000000004). */
const arrondi = (c: Cellule): Cellule =>
  c.valeur === null ? c : val(auCentime(c.valeur));

export function construireUsages(entree: {
  usages: readonly UsageCalc[];
  synthese: readonly SyntheseUsageCalc[];
  achats?: readonly AchatCalc[];
  stocks?: readonly StockProduitCalc[];
  /** Nom de la campagne affichée (« 2024 / 2025 ») : origine « Report de stock 23/24 ». */
  nomCampagne?: string;
}): EcranUsages {
  const ids = new Set(entree.synthese.map((s) => s.id));
  const usagesHorsCampagne = entree.usages
    .filter((u) => !u.synthese || !ids.has(u.synthese))
    .map((u) => u.id);
  const usages = entree.usages.filter((u) => u.synthese && ids.has(u.synthese));
  const cultures = colonnes(entree.synthese, usages);
  const achats = new Map((entree.achats ?? []).map((a) => [a.id, a]));
  const stocks = new Map((entree.stocks ?? []).map((s) => [s.id, s]));

  // Regroupement par origine puis par sorte (pour que les totaux par catégorie = Synthèse).
  const groupes = new Map<string, { origine: Origine; us: UsageCalc[] }>();
  for (const u of usages) {
    const o = origineDe(u);
    const cle = `${o.cle}|${estAVerifier(u, "sorte") ? "" : (u.sorte ?? "")}`;
    const g = groupes.get(cle) ?? { origine: o.origine, us: [] };
    g.us.push(u);
    groupes.set(cle, g);
  }
  const lignes = trierUsages(
    [...groupes].map(([cle, g]) =>
      construireLigne(cle, g.origine, g.us, cultures, achats, stocks, entree.nomCampagne),
    ),
    "date-desc",
  );

  const n = cultures.length;
  const categories = SORTES.map((s) =>
    totalCategorie(
      s,
      s,
      lignes.filter((l) => l.sorte === s),
      n,
    ),
  );
  const aVerifier = lignes.filter((l) => l.sorte === A_VERIFIER);
  if (aVerifier.length)
    categories.push(totalCategorie(A_VERIFIER, "À vérifier", aVerifier, n));

  // Contrôle : Σ usages par sorte et par culture = rollups de la Synthèse.
  const ecartsSynthese: EcartSynthese[] = [];
  const champs: Record<Sorte, keyof SyntheseUsageCalc> = {
    Intrants: "totalIntrants",
    "Travaux agricoles": "totalPrestations",
    "Frais généraux": "totalFraisGeneraux",
  };
  for (const s of entree.synthese) {
    const i = cultures.findIndex((c) => c.syntheseId === s.id);
    for (const sorte of SORTES) {
      const attendu = s[champs[sorte]];
      if (typeof attendu !== "number") continue;
      const cat = categories.find((c) => c.cle === sorte)!;
      const obtenu = i < 0 ? 0 : (cat.parCulture[i].valeur ?? 0);
      if (cts(obtenu) !== cts(attendu))
        ecartsSynthese.push({
          syntheseId: s.id,
          culture: s.nomCulture ?? A_VERIFIER,
          sorte,
          usagesEur: obtenu,
          syntheseEur: attendu,
        });
    }
  }

  return {
    cultures,
    lignes,
    categories,
    tous: totalCategorie(TOUS, "Tous les usages", lignes, n),
    usagesHorsCampagne,
    ecartsSynthese,
  };
}

// ---------- Onglets, liste, tri ----------

export const TRIS_USAGES = [
  { cle: "date-desc", libelle: "Date (récent d’abord)" },
  { cle: "date-asc", libelle: "Date (ancien d’abord)" },
  { cle: "montant-desc", libelle: "Montant (plus grand d’abord)" },
  { cle: "montant-asc", libelle: "Montant (plus petit d’abord)" },
  { cle: "libelle", libelle: "Libellé (A → Z)" },
  { cle: "sorte", libelle: "Sorte" },
] as const;
export type TriUsages = (typeof TRIS_USAGES)[number]["cle"];

/** Tri de la maquette ; sans date toujours à la fin ; à égalité, ordre des clés (stable d'un rendu à l'autre). */
export function trierUsages(
  lignes: readonly LigneUsage[],
  tri: TriUsages,
): LigneUsage[] {
  const date = (dir: 1 | -1) => (a: LigneUsage, b: LigneUsage) => {
    const p = a.date.valeur;
    const q = b.date.valeur;
    if (p === q) return 0;
    if (p === null) return 1;
    if (q === null) return -1;
    return dir * p.localeCompare(q);
  };
  const montant = (l: LigneUsage) => l.totalEur.valeur ?? 0;
  const lib = (l: LigneUsage) => l.libelle.valeur ?? "";
  const cmp: Record<TriUsages, (a: LigneUsage, b: LigneUsage) => number> = {
    "date-desc": date(-1),
    "date-asc": date(1),
    "montant-desc": (a, b) => montant(b) - montant(a),
    "montant-asc": (a, b) => montant(a) - montant(b),
    libelle: (a, b) => lib(a).localeCompare(lib(b), "fr"),
    sorte: (a, b) =>
      a.sorte.localeCompare(b.sorte, "fr") ||
      lib(a).localeCompare(lib(b), "fr"),
  };
  const c = cmp[tri] ?? cmp["date-desc"];
  return [...lignes].sort(
    (a, b) => c(a, b) || a.cle.localeCompare(b.cle, "fr", { numeric: true }),
  );
}

/** « 1 usage », « 12 usages », « aucun usage ». */
export function texteNombreUsages(n: number): string {
  return n === 0 ? "aucun usage" : `${n} usage${n > 1 ? "s" : ""}`;
}

export type OngletUsages = {
  cle: string;
  libelle: string;
  nbLignes: number;
  totalEur: Cellule;
  /** « 77 usages · 50 628,48 € » (maquette). */
  sousTitre: string;
};

/** Onglets de la maquette (compte et total de toute la campagne, sans la recherche). */
export function ongletsUsages(ecran: EcranUsages): OngletUsages[] {
  const o = (
    t: TotalCategorie,
    cle: string,
    libelle: string,
  ): OngletUsages => ({
    cle,
    libelle,
    nbLignes: t.nbLignes,
    totalEur: t.totalEur,
    sousTitre: `${texteNombreUsages(t.nbLignes)} · ${t.totalEur.aVerifier ? "à vérifier" : `${euros(t.totalEur.valeur ?? 0)} €`}`,
  });
  return [
    o(ecran.tous, TOUS, "Tous les usages"),
    ...ecran.categories.map((c) => o(c, c.cle, c.libelle)),
  ];
}

/** La ligne contient-elle le texte cherché (libellé, famille, N° sortie), sans accents ni majuscules ? */
export function correspondUsage(l: LigneUsage, recherche: string): boolean {
  const q = normaliser(recherche.trim());
  if (!q) return true;
  return [l.libelle.valeur, l.famille.valeur, l.numeroSortie].some(
    (t) => t && normaliser(t).includes(q),
  );
}

export type ListeUsages = {
  /** « Tous les usages », « Intrants »… */
  titre: string;
  /** « 77 usages ». */
  nombre: string;
  lignes: LigneUsage[];
  /** Ligne « Total par culture » : Σ des lignes affichées (onglet + recherche). */
  totalParCulture: Cellule[];
  totalEur: Cellule;
};

export function listerUsages(
  ecran: EcranUsages,
  options: { onglet: string; recherche?: string; tri?: TriUsages },
): ListeUsages {
  const tous = options.onglet === TOUS;
  const cat = ecran.categories.find((c) => c.cle === options.onglet);
  const lignes = trierUsages(
    ecran.lignes.filter(
      (l) =>
        (tous || l.sorte === options.onglet) &&
        correspondUsage(l, options.recherche ?? ""),
    ),
    options.tri ?? "date-desc",
  );
  const t = totalCategorie(TOUS, "", lignes, ecran.cultures.length);
  return {
    titre: tous ? "Tous les usages" : (cat?.libelle ?? options.onglet),
    nombre: texteNombreUsages(lignes.length),
    lignes,
    totalParCulture: t.parCulture,
    totalEur: t.totalEur,
  };
}

/** Propositions du menu déroulant de la recherche : libellés des lignes données (l'onglet choisi), voir `proposerTextes`. */
export function suggestionsRecherche(lignes: readonly LigneUsage[], saisie: string, n?: number): string[] {
  return proposerTextes(
    lignes.map((l) => (l.libelle.aVerifier ? null : l.libelle.valeur)),
    saisie,
    n,
  );
}

export type AffichageUsage = {
  texte: string;
  etat: "vide" | "a-verifier" | "normal";
};

/** Montant d'une cellule : « 1 234,56 » ; « — » si vide ou 0 (maquette) ; « à vérifier ». */
export function afficherMontantUsage(c: Cellule): AffichageUsage {
  if (c.aVerifier) return { texte: "à vérifier", etat: "a-verifier" };
  if (c.valeur === null || cts(c.valeur) === 0)
    return { texte: "—", etat: "vide" };
  return { texte: euros(c.valeur), etat: "normal" };
}

// ---------- Formulaire : produit en stock ----------

export type ProduitEnStock = {
  stockProduitId: string;
  nom: string;
  famille: string | null;
  unite: string;
  disponibleQte: number;
  /** « 7 l en stock ». */
  texteDisponible: string;
  /** PMP glissant courant. */
  pmp: number | null;
  aVerifier: boolean;
};

const texteQuantite = (q: number, unite: string) =>
  `${quantiteFr(q)}${unite ? ` ${unite}` : ""}`;

/**
 * Liste « Produit en stock » de Nouvel usage : produits de la campagne avec un disponible > 0 (toutes familles),
 * triés par nom ; recherche sur le nom ou la famille, sans accents ni majuscules.
 */
export function produitsEnStock(
  entree: {
    stocks: readonly StockProduitCalc[];
    achats: readonly AchatStockCalc[];
    usages: readonly UsageStockCalc[];
    campagne?: CampagneStockCalc;
  },
  recherche = "",
): ProduitEnStock[] {
  const q = normaliser(recherche.trim());
  return stocksDisponibles(entree)
    .map((e) => ({
      stockProduitId: e.stockProduitId,
      nom: e.nom.valeur ?? A_VERIFIER,
      famille: e.famille,
      unite: e.unite,
      disponibleQte: e.disponibleQte.valeur ?? 0,
      texteDisponible: `${texteQuantite(e.disponibleQte.valeur ?? 0, e.unite)} en stock`,
      pmp: e.pmp.valeur,
      aVerifier: e.aVerifier,
    }))
    .filter(
      (p) =>
        !q ||
        normaliser(p.nom).includes(q) ||
        normaliser(p.famille ?? "").includes(q),
    );
}

// ---------- Formulaire : simulation de la sortie (PMP glissant) ----------

const NOUVELLE = "__nouvelle-sortie__";

export type SimulationSortie = {
  /** Quantité qu'on peut sortir à cette date sans rendre négatif un mouvement suivant. */
  disponibleQte: number;
  /** PMP juste avant la sortie (null : rien en stock avec une quantité). */
  pmp: number | null;
  /** Valeur de la sortie (rejeu : qté × PMP du moment, au centime ; toute la valeur restante si elle vide le stock). */
  valeurEur: number | null;
  erreurQuantite: ErreurSortie | null;
  /** Sorties suivantes (déjà en base) dont la valeur change avec cette saisie. */
  sortiesRecalculees: SortieRecalculee[];
  /** Stock imparfait (mouvement sans date, quantité à vérifier…). */
  aVerifier: boolean;
};

/**
 * Sortie de stock rejouée à sa date (decisions.md 10/12 « Prix moyen pondéré glissant ») : la sortie est insérée
 * parmi les mouvements du Stock produit (le même jour : après les entrées et après les sorties déjà saisies ; sans
 * date : à la fin). `remplace` = N° sortie (ou ID d'usage) modifiée : elle est retirée avant le rejeu, son produit
 * retourne au disponible.
 */
export function simulerSortie(entree: {
  stock: StockProduitCalc;
  achats: readonly AchatStockCalc[];
  usages: readonly UsageStockCalc[];
  date: string | null;
  quantite: number | null;
  remplace?: string | null;
}): SimulationSortie {
  const { stock, remplace } = entree;
  const ouvertureQte = nombre(stock, "ouvertureQte");
  const ouvertureEur = nombre(stock, "ouvertureEur");
  const { mouvements } = mouvementsDuStock(stock, entree);
  const autres = mouvements.filter((m) => m.id !== remplace);
  const q = entree.quantite ?? 0;
  const rejeu = rejouerStock({
    ouvertureQte: ouvertureQte.valeur ?? 0,
    ouvertureEur: ouvertureEur.valeur ?? 0,
    mouvements: [
      ...autres,
      {
        id: NOUVELLE,
        sens: "sortie",
        date: entree.date || null,
        quantite: q,
        montantEur: null,
      },
    ],
  });
  const i = rejeu.mouvements.findIndex((m) => m.id === NOUVELLE);
  const avant = rejeu.mouvements[i - 1];
  const ouvQ = ouvertureQte.valeur ?? 0;
  const qteAvant = avant ? avant.qteApres : ouvQ;
  const pmp = avant
    ? avant.pmpApres
    : ouvQ > 0
      ? (ouvertureEur.valeur ?? 0) / ouvQ
      : null;
  // Les états suivants comptent déjà la sortie : + q pour retrouver le stock sans elle.
  const apres = rejeu.mouvements.slice(i + 1).map((m) => m.qteApres + q);
  const disponibleQte = Math.max(0, mil(Math.min(qteAvant, ...apres)) / 1000);

  const valeursEnBase: Record<string, number> = {};
  for (const u of entree.usages) {
    if (u.stockProduit !== stock.id && !(stock.usages ?? []).includes(u.id))
      continue;
    const cle = u.numeroSortie || u.id;
    if (cle === remplace) continue;
    valeursEnBase[cle] = (valeursEnBase[cle] ?? 0) + (u.montantEur ?? 0);
  }
  const sortie = rejeu.mouvements[i];
  const autresAVerifier = rejeu.mouvements.some(
    (m) => m.id !== NOUVELLE && m.anomalie === "a-verifier",
  );
  return {
    disponibleQte,
    pmp,
    valeurEur: entree.quantite && pmp !== null ? sortie.valeurEur : null,
    erreurQuantite: erreursSortie(entree.quantite, disponibleQte),
    sortiesRecalculees: recalculerSorties(rejeu, valeursEnBase),
    aVerifier:
      ouvertureQte.aVerifier || ouvertureEur.aVerifier || autresAVerifier,
  };
}

/** Message sous « Quantité sortie du stock » (maquette). */
export function messageQuantite(
  erreur: ErreurSortie | null,
  disponibleQte: number,
  unite: string,
): string | null {
  if (erreur === "vide") return "La quantité ne peut pas être vide ou à 0.";
  if (erreur === "superieure")
    return `Il n’y a que ${texteQuantite(disponibleQte, unite)} en stock.`;
  return null;
}

// ---------- Formulaire : usage par culture ----------

/** Cultures du formulaire (surface > 0, ordre des cultures). Aucune cochée par défaut (decisions.md 27/11). */
export const culturesUsage = (
  synthese: readonly SyntheseAchatCalc[],
): CultureAchat[] => culturesAchat(synthese);

export type PartSortie = {
  syntheseId: string;
  cochee: boolean;
  /** Valeur grise : % entier (mode « pct ») ou quantité (mode « qte ») ; null sans quantité en mode « qte ». */
  proposee: number | null;
  saisie: boolean;
  /** Quantité de la culture (3 décimales) : ce qui sera écrit dans Usages.Quantité. */
  quantite: number;
  /** Part en % de la quantité sortie ; null sans quantité. */
  pct: number | null;
  /** Montant de la culture, au centime : ce qui sera écrit dans Usages.Montant. */
  montantEur: number | null;
  /** `Usages.Mode`. */
  mode: "Saisi" | "Prorata surfaces";
};

export type RepartitionSortie = {
  parts: PartSortie[];
  totalQte: number;
  /** Σ des % (mode « pct » : valeurs tapées ou proposées). */
  totalPct: number;
  /** « Montant affecté » = Σ montants des cultures. */
  montantAffecteEur: number | null;
  erreur: "quantite" | "aucune-culture" | "reste" | "negatif" | null;
  /** Texte sous « Montant affecté » (maquette). */
  message: string;
};

/**
 * Usage par culture d'une sortie de stock (maquette NouvelUsage, decisions.md 27/11 « Nouvel usage »).
 * - Sans saisie : % ENTIERS au prorata des surfaces des cultures cochées, au plus fort reste (décision du 15/12/2026,
 *   remplace « le reste sur la dernière culture ») ; en mode « qte », quantité proposée = quantité × % ÷ 100, au millième, la
 *   dernière prenant le reste. Surfaces toutes vides : tout sur la dernière culture cochée.
 * - DÈS QU'UNE culture est saisie, les autres cultures cochées passent à 0 (même règle que l'achat, confirmée par
 *   Nardis le 10/12 ; la maquette de l'usage gardait les valeurs proposées : choix de l'agent, à valider).
 * - Montants : valeur de la sortie × quantité de la culture ÷ quantité sortie, au centime ; quand tout est réparti,
 *   le reste des arrondis va sur la dernière culture qui a une quantité (Σ = valeur de la sortie).
 * - « Tout est réparti » : Σ % = 100 (mode « pct ») ou Σ quantités = quantité sortie au millième (mode « qte »).
 */
export function repartirSortie(entree: {
  quantite: number | null;
  valeurEur: number | null;
  unite: string;
  mode: "pct" | "qte";
  cultures: readonly { syntheseId: string; surfaceHa: number | null }[];
  cochees: readonly string[];
  /** Valeurs tapées (% ou quantité selon le mode) ; null / absent = non saisi. */
  saisies: Readonly<Record<string, number | null | undefined>>;
}): RepartitionSortie {
  const { quantite: q, valeurEur: v, mode, cultures, unite } = entree;
  const cochees = new Set(entree.cochees);
  const actives = cultures.filter((c) => cochees.has(c.syntheseId));
  const saisie = (id: string) => {
    const x = entree.saisies[id];
    return cochees.has(id) && typeof x === "number" && Number.isFinite(x)
      ? x
      : null;
  };
  const avecSaisie = actives.some((c) => saisie(c.syntheseId) !== null);

  // % proposés : entiers, au plus fort reste (décision du 15/12/2026) : total 100, jamais négatif.
  const pcts = auPlusFortReste(100, actives.map((c) => c.surfaceHa ?? 0));
  const pctProposes = new Map(actives.map((c, i) => [c.syntheseId, pcts[i]]));
  // Quantités proposées (millièmes, reste sur la dernière).
  const qMil = q === null ? null : mil(q);
  const qteProposees = new Map<string, number>();
  if (qMil !== null) {
    let a = 0;
    actives.forEach((c, i) => {
      const x =
        i === actives.length - 1
          ? qMil - a
          : Math.round((qMil * (pctProposes.get(c.syntheseId) ?? 0)) / 100);
      qteProposees.set(c.syntheseId, x);
      a += x;
    });
    if ([...qteProposees.values()].some((x) => x < 0))
      auPlusFortReste(qMil, pcts).forEach((x, i) => qteProposees.set(actives[i].syntheseId, x));
  }

  // Quantités retenues (millièmes).
  const qtes = new Map<string, number>();
  for (const c of actives) {
    const id = c.syntheseId;
    const s = saisie(id);
    if (!avecSaisie) qtes.set(id, qteProposees.get(id) ?? 0);
    else if (s === null) qtes.set(id, 0);
    else
      qtes.set(
        id,
        mode === "pct"
          ? qMil === null
            ? 0
            : Math.round((qMil * s) / 100)
          : mil(s),
      );
  }
  const totalPct = actives.reduce(
    (a, c) =>
      a +
      (avecSaisie
        ? (saisie(c.syntheseId) ?? 0)
        : (pctProposes.get(c.syntheseId) ?? 0)),
    0,
  );
  // % tapés qui font 100 : l'arrondi des quantités va sur la dernière culture saisie.
  if (
    avecSaisie &&
    mode === "pct" &&
    qMil !== null &&
    Math.abs(totalPct - 100) < 0.01
  ) {
    const derniere = actives
      .filter((c) => saisie(c.syntheseId) !== null)
      .at(-1)!.syntheseId;
    const s = [...qtes.values()].reduce((a, x) => a + x, 0);
    qtes.set(derniere, (qtes.get(derniere) ?? 0) + qMil - s);
    const tapes = actives.map((c) => saisie(c.syntheseId) ?? 0);
    if (tapes.every((x) => x >= 0) && [...qtes.values()].some((x) => x < 0))
      auPlusFortReste(qMil, tapes).forEach((x, i) => qtes.set(actives[i].syntheseId, x));
  }
  const totalMil = [...qtes.values()].reduce((a, x) => a + x, 0);

  let erreur: RepartitionSortie["erreur"] = null;
  if (q === null) erreur = "quantite";
  else if (!actives.length) erreur = "aucune-culture";
  else if ([...qtes.values()].some((x) => x < 0)) erreur = "negatif";
  else if (
    mode === "pct" ? Math.abs(totalPct - 100) >= 0.01 : totalMil !== qMil
  )
    erreur = "reste";

  // Montants (centimes).
  const montants = new Map<string, number>();
  if (v !== null && q) {
    const vCts = cts(v);
    for (const [id, x] of qtes)
      montants.set(id, Math.round((vCts * x) / (qMil as number)));
    if (!erreur) {
      const derniere = actives
        .filter((c) => (qtes.get(c.syntheseId) ?? 0) !== 0)
        .at(-1);
      if (derniere) {
        const s = [...montants.values()].reduce((a, x) => a + x, 0);
        montants.set(
          derniere.syntheseId,
          (montants.get(derniere.syntheseId) ?? 0) + vCts - s,
        );
      }
    }
  }

  const parts = cultures.map((c): PartSortie => {
    const id = c.syntheseId;
    const cochee = cochees.has(id);
    const x = cochee ? (qtes.get(id) ?? 0) : 0;
    const s = saisie(id);
    const proposee = !cochee
      ? 0
      : mode === "pct"
        ? avecSaisie
          ? 0
          : (pctProposes.get(id) ?? 0)
        : qMil === null
          ? null
          : avecSaisie
            ? 0
            : (qteProposees.get(id) ?? 0) / 1000;
    return {
      syntheseId: id,
      cochee,
      proposee,
      saisie: s !== null,
      quantite: x / 1000,
      pct: qMil ? (x / qMil) * 100 : null,
      montantEur:
        v === null || !q ? null : cochee ? (montants.get(id) ?? 0) / 100 : 0,
      mode: s !== null ? "Saisi" : "Prorata surfaces",
    };
  });
  const montantAffecteEur =
    v === null || !q
      ? null
      : [...montants.values()].reduce((a, x) => a + x, 0) / 100;
  const pctFr = (x: number) =>
    x.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const message =
    erreur === "quantite"
      ? "Indiquez la quantité sortie"
      : erreur === "aucune-culture"
        ? "Cochez au moins une culture"
        : erreur === "negatif"
          ? "Une part ne peut pas être négative"
          : erreur === "reste"
            ? mode === "pct"
              ? `Total : ${pctFr(totalPct)} % au lieu de 100 %`
              : `Total : ${texteQuantite(totalMil / 1000, unite)} au lieu de ${texteQuantite(q as number, unite)}`
            : "✓ Tout est réparti";
  return {
    parts,
    totalQte: totalMil / 1000,
    totalPct,
    montantAffecteEur,
    erreur,
    message,
  };
}

// ---------- Formulaire : erreurs ----------

export type SaisieUsage = {
  /** ISO ou vide. */
  date: string | null;
  stockProduitId: string | null;
  quantite: number | null;
  /** `simulerSortie(...).erreurQuantite` (null sans produit choisi). */
  erreurQuantite: ErreurSortie | null;
  repartition: RepartitionSortie;
};

export type ErreurUsage = "date" | "produit" | "quantite" | "repartition";

export const MESSAGES_USAGE: Record<
  Exclude<ErreurUsage, "quantite" | "repartition">,
  string
> = {
  date: "Indiquez la date.",
  produit: "Choisissez un produit en stock.",
};

/**
 * Erreurs au clic sur Enregistrer (maquette, decisions.md 27/11 « Erreurs de saisie » et « Nouvel usage ») : date ;
 * produit ; quantité vide, 0 ou au-delà du disponible ; répartition qui ne tombe pas juste (comptée seulement si
 * une quantité est tapée, comme la maquette).
 */
export function erreursUsage(s: SaisieUsage): ErreurUsage[] {
  const e: ErreurUsage[] = [];
  if (!s.date?.trim()) e.push("date");
  if (!s.stockProduitId) e.push("produit");
  if (!s.quantite || (s.stockProduitId && s.erreurQuantite)) e.push("quantite");
  if (s.quantite !== null && s.repartition.erreur) e.push("repartition");
  return e;
}

/** Bandeau rouge (maquette) ; null sans erreur. */
export function bandeauErreursUsage(
  erreurs: readonly ErreurUsage[],
): string | null {
  if (!erreurs.length) return null;
  const rep = erreurs.includes("repartition")
    ? " (la répartition par culture ne tombe pas juste)"
    : "";
  return `${erreurs.length} ${erreurs.length > 1 ? "erreurs" : "erreur"} : corrigez les cases en rouge${rep}.`;
}

// ---------- Formulaire : enregistrement ----------

export type UsageAEcrire = {
  synthese: string;
  sorte: "Intrants";
  famille: string | null;
  stockProduit: string;
  numeroSortie: string;
  /** ISO. */
  date: string;
  quantite: number;
  montantEur: number;
  mode: "Saisi" | "Prorata surfaces";
};

/**
 * Usages à écrire pour une sortie sans erreur : un par culture cochée dont la quantité n'est pas nulle. Sorte
 * « Intrants », famille = celle du produit (pilote la ligne de la Synthèse). Null si la répartition est en erreur.
 */
export function usagesDeLaSortie(entree: {
  numeroSortie: string;
  date: string;
  stockProduitId: string;
  famille: string | null;
  repartition: RepartitionSortie;
}): UsageAEcrire[] | null {
  const r = entree.repartition;
  if (r.erreur || r.montantAffecteEur === null) return null;
  return r.parts
    .filter((p) => p.cochee && p.quantite !== 0)
    .map((p) => ({
      synthese: p.syntheseId,
      sorte: "Intrants",
      famille: entree.famille,
      stockProduit: entree.stockProduitId,
      numeroSortie: entree.numeroSortie,
      date: entree.date,
      quantite: p.quantite,
      montantEur: p.montantEur ?? 0,
      mode: p.mode,
    }));
}

/**
 * N° d'une nouvelle sortie : `S-<année de récolte>-NNNN` (format de schema.md, « S-2026-0001 »), suivant le plus
 * grand numéro de la même année. Toutes les lignes (une par culture) de la sortie reçoivent le même N°.
 */
export function prochainNumeroSortie(
  anneeRecolte: number,
  usages: readonly { numeroSortie?: string }[],
): string {
  const prefixe = `S-${anneeRecolte}-`;
  const n = usages
    .map((u) => u.numeroSortie ?? "")
    .filter((x) => x.startsWith(prefixe))
    .map((x) => Number(x.slice(prefixe.length)))
    .filter((x) => Number.isInteger(x));
  return `${prefixe}${String(Math.max(0, ...n) + 1).padStart(4, "0")}`;
}

// ---------- Formulaire : Modifier l'usage ----------

export type SortieExistante = {
  numeroSortie: string;
  /** ISO ; null si les usages n'ont pas la même date. */
  date: string | null;
  stockProduitId: string | null;
  quantite: number | null;
  cochees: string[];
  mode: "pct" | "qte";
  /** {} si les quantités en base sont le prorata proposé ; sinon toutes les quantités par culture (mode « qte »). */
  saisies: Record<string, number>;
  /** Usages de la sortie par ligne Synthèse (mise à jour / suppression à l'enregistrement). */
  usagesParSynthese: Record<string, string[]>;
  /** Usages liés à une culture hors de la campagne ou sans culture : à vérifier. */
  usagesHorsCampagne: string[];
  aVerifier: boolean;
};

/** Valeurs de départ de « Modifier l'usage » (sortie de stock désignée par son N°, à défaut l'ID de l'usage). */
export function sortiePourFormulaire(
  numeroSortie: string,
  usages: readonly UsageCalc[],
  cultures: readonly CultureAchat[],
): SortieExistante | null {
  const us = usages.filter(
    (u) =>
      u.numeroSortie === numeroSortie ||
      (!u.numeroSortie && u.id === numeroSortie),
  );
  if (!us.length) return null;
  const ids = new Set(cultures.map((c) => c.syntheseId));
  const usagesParSynthese: Record<string, string[]> = {};
  const qtes: Record<string, number> = {};
  const usagesHorsCampagne: string[] = [];
  for (const u of us) {
    if (!u.synthese || !ids.has(u.synthese)) {
      usagesHorsCampagne.push(u.id);
      continue;
    }
    (usagesParSynthese[u.synthese] ??= []).push(u.id);
    qtes[u.synthese] = (qtes[u.synthese] ?? 0) + (u.quantite ?? 0);
  }
  const cochees = cultures
    .filter((c) => c.syntheseId in usagesParSynthese)
    .map((c) => c.syntheseId);
  const dates = new Set(us.map((u) => u.date ?? ""));
  const stocks = new Set(us.map((u) => u.stockProduit ?? ""));
  const quantite = us.some((u) => typeof u.quantite !== "number")
    ? null
    : us.reduce((a, u) => a + (u.quantite ?? 0), 0);
  const prorata = repartirSortie({
    quantite,
    valeurEur: null,
    unite: "",
    mode: "qte",
    cultures,
    cochees,
    saisies: {},
  });
  const estProrata =
    quantite !== null &&
    !usagesHorsCampagne.length &&
    prorata.parts.every(
      (p) => mil(p.quantite) === mil(qtes[p.syntheseId] ?? 0),
    );
  const saisies: Record<string, number> = {};
  if (!estProrata)
    for (const id of cochees) saisies[id] = mil(qtes[id] ?? 0) / 1000;
  return {
    numeroSortie,
    date: dates.size === 1 ? [...dates][0] || null : null,
    stockProduitId: stocks.size === 1 ? [...stocks][0] || null : null,
    quantite: quantite === null ? null : mil(quantite) / 1000,
    cochees,
    mode: estProrata ? "pct" : "qte",
    saisies,
    usagesParSynthese,
    usagesHorsCampagne,
    aVerifier:
      dates.size > 1 ||
      stocks.size > 1 ||
      quantite === null ||
      usagesHorsCampagne.length > 0 ||
      us.some((u) => u.aVerifier.length > 0),
  };
}
