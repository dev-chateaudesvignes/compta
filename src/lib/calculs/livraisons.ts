/**
 * Écran Livraisons (maquettes Livraisons.dc.html, NouvelleLivraison.dc.html) : calculs d'affichage.
 * TypeScript pur : ni React ni Airtable. Poids en kg, tonnages en t (kg ÷ 1000), surfaces en ha.
 *
 * API pour le front :
 * - `construireLivraisons({ cultures, livraisons, assolement })` → onglets culture (ordre `Cultures.Ordre`),
 *   avec pour chacun : totaux (nb de bons, brut, net), lignes du tableau triées, tableau « Rendement par champ ».
 *   Entrées : TOUTES les cultures, et les livraisons / lignes d'assolement de LA campagne affichée.
 * - `detailLivraison(ligne, mesures)` → lignes de la fenêtre « Voir le détail » (mesures de la culture).
 * - `champsDuFormulaire(mesures)` → champs du formulaire Nouvelle / Modifier livraison, dans l'ordre.
 * - `optionsChamp(onglet)` → liste « Champ (facultatif) » du formulaire.
 * - `preremplir(saisie)` (+ `poidsNetPropose`, `poidsCalibrePropose`, `orgettesProposees`) → valeurs grises.
 * - `lireNombreFr("12,5")` → 12.5 ; `afficherNombre(cellule, decimales, unite)` → texte français.
 *
 * Données imparfaites (convention de synthese.ts) : une valeur « à vérifier » donne une cellule
 * `{ valeur: null, aVerifier: true }` et rend « à vérifier » les totaux qui en dépendent. Rien ne plante.
 */
import { nombreFr, type Affichage } from "./format";
import type { Cellule } from "./synthese";

export type { Cellule };

/** Un texte (date, n° de bon, nom de champ) : vide (null) ou « à vérifier ». */
export type Texte = { valeur: string | null; aVerifier: boolean };

export type ChampsAVerifier = { aVerifier: readonly { cle: string }[] };

// ---------- Entrées (mêmes clés que les schémas de lecture, pour pouvoir les étaler) ----------

export type CultureCalc = ChampsAVerifier & {
  id: string;
  nom?: string;
  ordre?: number;
  couleur?: string;
  /** Décochée = Jachère : pas d'onglet, sauf si la culture a quand même des livraisons. */
  seLivre?: boolean;
  /** `Cultures.Mesures de livraison` (options inconnues ignorées). */
  mesuresDeLivraison?: readonly string[];
};

export type LivraisonCalc = ChampsAVerifier & {
  id: string;
  /** Culture de la ligne Synthèse liée (la couche données la résout). Absente = livraison « à vérifier ». */
  cultureId?: string;
  numeroBl?: string;
  /** ISO aaaa-mm-jj. */
  date?: string;
  /** Lien Assolement (champ de la livraison) ; absent = « Sans champ ». */
  assolement?: string;
  poidsBrutKg?: number;
  impuretesPct?: number;
  poidsNetKg?: number;
  humiditePct?: number;
  poidsSpecifiqueKgHl?: number;
  proteinesPct?: number;
  germesPct?: number;
  calibragePct?: number;
  poidsCalibreKg?: number;
  orgettesKg?: number;
  variete?: string;
  ergotPct?: number;
  grelePct?: number;
  observations?: string;
};

export type AssolementCalc = ChampsAVerifier & {
  id: string;
  /** ID de la culture. */
  culture?: string;
  surfaceHa?: number;
  /** Nom du champ lié (`Champs.Nom`), résolu par la couche données. */
  nomChamp?: string;
};

// ---------- Sorties ----------

export type LigneLivraison = {
  id: string;
  date: Texte;
  /** jj/mm/aaaa. */
  dateFr: Texte;
  numeroBl: Texte;
  /** Nom du champ ; null = aucun champ ; « à vérifier » si le lien ne pointe pas vers un champ de la culture. */
  champ: Texte;
  poidsBrutKg: Cellule;
  impuretesPct: Cellule;
  poidsNetKg: Cellule;
  humiditePct: Cellule;
  observations: string;
  /** Au moins une valeur de la livraison est à vérifier. */
  aVerifier: boolean;
  /** Livraison d'origine (pour la fenêtre « Voir le détail » et le formulaire Modifier). */
  source: LivraisonCalc;
};

export type RendementChamp = {
  assolementId: string;
  nom: Texte;
  surfaceHa: Cellule;
  nbBons: number;
  /** null si aucune livraison sur ce champ. */
  livreT: Cellule;
  rendementTHa: Cellule;
};

export type RendementCulture = {
  /** Lignes d'assolement de la culture (surface décroissante), même sans livraison. */
  lignes: RendementChamp[];
  /** Livraisons sans champ (ou rattachées à un champ d'une autre culture) ; null s'il n'y en a pas. */
  sansChamp: { nbBons: number; livreT: Cellule; liensAVerifier: number } | null;
  /** Total de la culture : surface = Σ surfaces des lignes ; livré = toutes les livraisons ; rendement = livré ÷ surface. */
  total: { surfaceHa: Cellule; livreT: Cellule; rendementTHa: Cellule };
};

export type OngletCulture = {
  cultureId: string;
  nom: Texte;
  couleur: string;
  nbBons: number;
  poidsBrutKg: Cellule;
  poidsNetKg: Cellule;
  /** Pour le sous-titre de l'onglet (« 7 bons · 153,4 t »). */
  livreT: Cellule;
  /** Mesures en plus des champs de base (ordre du formulaire). */
  mesures: CleMesure[];
  lignes: LigneLivraison[];
  rendement: RendementCulture;
  /** Lignes d'assolement de la culture, triées (pour la liste « Champ » du formulaire). */
  assolement: AssolementCalc[];
};

export type EcranLivraisons = {
  onglets: OngletCulture[];
  /** Livraisons dont la culture est introuvable (lien Synthèse vide ou faux) : à montrer « à vérifier ». */
  sansCulture: LigneLivraison[];
};

// ---------- Outils ----------

const vide: Cellule = { valeur: null, aVerifier: false };
const aVerif: Cellule = { valeur: null, aVerifier: true };
const val = (valeur: number | null): Cellule => ({ valeur, aVerifier: false });
const texte = (valeur: string | null | undefined): Texte => ({ valeur: valeur ?? null, aVerifier: false });
const texteAVerif: Texte = { valeur: null, aVerifier: true };

export const estAVerifier = (x: ChampsAVerifier, cle: string) => x.aVerifier.some((a) => a.cle === cle);

/** Nombre d'un enregistrement lu : « à vérifier » si le champ l'est, vide s'il manque. */
export function nombre<T extends ChampsAVerifier>(x: T, cle: keyof T & string): Cellule {
  if (estAVerifier(x, cle)) return aVerif;
  const v = x[cle];
  return typeof v === "number" && Number.isFinite(v) ? val(v) : vide;
}

/** Valeur obligatoire et ≠ 0 (poids net, surface d'assolement) : vide ou 0 = à vérifier. */
function obligatoire<T extends ChampsAVerifier>(x: T, cle: keyof T & string): Cellule {
  const c = nombre(x, cle);
  return c.valeur ? c : aVerif;
}

export function somme(cells: Cellule[]): Cellule {
  if (cells.some((c) => c.aVerifier)) return aVerif;
  return val(cells.reduce((a, c) => a + (c.valeur ?? 0), 0));
}

export function ratio(num: Cellule, den: Cellule): Cellule {
  if (num.aVerifier || den.aVerifier) return aVerif;
  if (!den.valeur || !num.valeur) return vide;
  return val(num.valeur / den.valeur);
}

const enTonnes = (kg: Cellule): Cellule => (kg.valeur === null ? kg : val(kg.valeur / 1000));

export function dateFr(iso: Texte): Texte {
  if (iso.aVerifier || iso.valeur === null) return iso;
  const m = iso.valeur.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? texte(`${m[3]}/${m[2]}/${m[1]}`) : texteAVerif;
}

/** Ordre des cultures : `Cultures.Ordre` (sans ordre à la fin), puis nom. */
export const parOrdre = (a: { ordre?: number; nom?: string }, b: { ordre?: number; nom?: string }) =>
  (a.ordre ?? 999) - (b.ordre ?? 999) || (a.nom ?? "").localeCompare(b.nom ?? "", "fr");

/** Tri du tableau : date croissante (sans date à la fin), puis n° de bon. */
function parDateEtBon(a: LigneLivraison, b: LigneLivraison): number {
  const da = a.date.valeur ?? "9999";
  const db = b.date.valeur ?? "9999";
  return (
    da.localeCompare(db) ||
    (a.numeroBl.valeur ?? "").localeCompare(b.numeroBl.valeur ?? "", "fr", { numeric: true }) ||
    a.id.localeCompare(b.id)
  );
}

/** Champs du rendement : surface décroissante, puis nom (comme la maquette). */
function parSurface(a: AssolementCalc, b: AssolementCalc): number {
  return (b.surfaceHa ?? 0) - (a.surfaceHa ?? 0) || (a.nomChamp ?? "").localeCompare(b.nomChamp ?? "", "fr");
}

// ---------- Lignes du tableau ----------

function ligne(l: LivraisonCalc, champs: Map<string, AssolementCalc>): LigneLivraison {
  const date = estAVerifier(l, "date") ? texteAVerif : texte(l.date);
  let champ: Texte = texte(null);
  if (estAVerifier(l, "assolement")) champ = texteAVerif;
  else if (l.assolement) {
    const a = champs.get(l.assolement);
    // Le champ doit porter la culture de la livraison (sinon : base modifiée à la main).
    const ok = a && a.nomChamp && !estAVerifier(a, "champ") && a.culture === l.cultureId;
    champ = ok ? texte(a.nomChamp) : texteAVerif;
  }
  return {
    id: l.id,
    date,
    dateFr: dateFr(date),
    numeroBl: estAVerifier(l, "numeroBl") || !l.numeroBl ? texteAVerif : texte(l.numeroBl),
    champ,
    poidsBrutKg: obligatoire(l, "poidsBrutKg"),
    impuretesPct: nombre(l, "impuretesPct"),
    poidsNetKg: obligatoire(l, "poidsNetKg"),
    humiditePct: nombre(l, "humiditePct"),
    observations: l.observations ?? "",
    aVerifier: l.aVerifier.length > 0 || !l.poidsNetKg || !l.poidsBrutKg || !l.numeroBl || !l.date,
    source: l,
  };
}

// ---------- Rendement par champ ----------

function rendement(lignes: LigneLivraison[], assol: AssolementCalc[]): RendementCulture {
  const parAssolement = new Map<string, LigneLivraison[]>();
  const sans: LigneLivraison[] = [];
  const ids = new Set(assol.map((a) => a.id));
  let liensAVerifier = 0;
  for (const l of lignes) {
    const a = l.source.assolement;
    if (a && ids.has(a)) parAssolement.set(a, [...(parAssolement.get(a) ?? []), l]);
    else {
      // Lien vers un champ d'une autre culture / campagne (base modifiée à la main) : compté sans champ.
      if (a || l.champ.aVerifier) liensAVerifier++;
      sans.push(l);
    }
  }

  const rows: RendementChamp[] = assol.map((a) => {
    const ls = parAssolement.get(a.id) ?? [];
    const surfaceHa = obligatoire(a, "surfaceHa");
    const livreT = ls.length ? enTonnes(somme(ls.map((l) => l.poidsNetKg))) : vide;
    return {
      assolementId: a.id,
      nom: a.nomChamp && !estAVerifier(a, "champ") ? texte(a.nomChamp) : texteAVerif,
      surfaceHa,
      nbBons: ls.length,
      livreT,
      rendementTHa: ls.length ? ratio(livreT, surfaceHa) : vide,
    };
  });

  const surfaceTotale = somme(rows.map((r) => r.surfaceHa));
  const livreTotal = lignes.length ? enTonnes(somme(lignes.map((l) => l.poidsNetKg))) : vide;
  return {
    lignes: rows,
    sansChamp: sans.length
      ? { nbBons: sans.length, livreT: enTonnes(somme(sans.map((l) => l.poidsNetKg))), liensAVerifier }
      : null,
    total: { surfaceHa: surfaceTotale, livreT: livreTotal, rendementTHa: ratio(livreTotal, surfaceTotale) },
  };
}

// ---------- Écran ----------

export function construireLivraisons(entree: {
  cultures: readonly CultureCalc[];
  livraisons: readonly LivraisonCalc[];
  assolement: readonly AssolementCalc[];
}): EcranLivraisons {
  const champs = new Map(entree.assolement.map((a) => [a.id, a]));
  const cultures = new Map(entree.cultures.map((c) => [c.id, c]));

  const parCulture = new Map<string, LigneLivraison[]>();
  const sansCulture: LigneLivraison[] = [];
  for (const l of entree.livraisons) {
    const ln = ligne(l, champs);
    if (l.cultureId && cultures.has(l.cultureId) && !estAVerifier(l, "cultureId")) {
      parCulture.set(l.cultureId, [...(parCulture.get(l.cultureId) ?? []), ln]);
    } else sansCulture.push({ ...ln, aVerifier: true });
  }

  const assolParCulture = new Map<string, AssolementCalc[]>();
  for (const a of entree.assolement) {
    if (a.culture) assolParCulture.set(a.culture, [...(assolParCulture.get(a.culture) ?? []), a]);
  }

  // Onglet = culture qui se livre et est dans l'assolement de la campagne, ou qui a des livraisons.
  const affichees = entree.cultures
    .filter((c) => parCulture.has(c.id) || (c.seLivre !== false && assolParCulture.has(c.id)))
    .sort(parOrdre);

  const onglets = affichees.map((c): OngletCulture => {
    const lignes = (parCulture.get(c.id) ?? []).sort(parDateEtBon);
    const assol = (assolParCulture.get(c.id) ?? []).sort(parSurface);
    const net = somme(lignes.map((l) => l.poidsNetKg));
    return {
      cultureId: c.id,
      nom: c.nom && !estAVerifier(c, "nom") ? texte(c.nom) : texteAVerif,
      couleur: c.couleur ?? "#6B7280",
      nbBons: lignes.length,
      poidsBrutKg: somme(lignes.map((l) => l.poidsBrutKg)),
      poidsNetKg: net,
      livreT: enTonnes(net),
      mesures: mesuresConnues(c.mesuresDeLivraison),
      lignes,
      rendement: rendement(lignes, assol),
      assolement: assol,
    };
  });

  return { onglets, sansCulture: sansCulture.sort(parDateEtBon) };
}

// ---------- Champs du formulaire et fenêtre « Voir le détail » ----------

/** Champs de base (toutes cultures), puis mesures, puis Observations (decisions.md « Livraisons », 27/11). */
const BASE = ["date", "numeroBl", "poidsBrutKg", "impuretesPct", "poidsNetKg", "humiditePct"] as const;

/** Mesures dans l'ordre du formulaire (= ordre des options de `Cultures.Mesures de livraison`). */
export const MESURES = {
  "Poids spécifique": "poidsSpecifiqueKgHl",
  Protéines: "proteinesPct",
  Germés: "germesPct",
  Calibrage: "calibragePct",
  "Poids calibré": "poidsCalibreKg",
  Orgettes: "orgettesKg",
  Variété: "variete",
  Ergot: "ergotPct",
  Grêle: "grelePct",
} as const;

export type CleMesure = (typeof MESURES)[keyof typeof MESURES];
export type CleChampLivraison = (typeof BASE)[number] | CleMesure | "observations";

/** Libellé, unité, décimales d'affichage (celles de la maquette ; ergot et grêle : choix). */
export const CHAMPS_LIVRAISON: Record<CleChampLivraison, { libelle: string; unite: string; decimales: number | null }> = {
  date: { libelle: "Date", unite: "", decimales: null },
  numeroBl: { libelle: "N° BL", unite: "", decimales: null },
  poidsBrutKg: { libelle: "Poids brut", unite: "kg", decimales: 0 },
  impuretesPct: { libelle: "Impuretés", unite: "%", decimales: 1 },
  poidsNetKg: { libelle: "Poids net", unite: "kg", decimales: 0 },
  humiditePct: { libelle: "Humidité", unite: "%", decimales: 1 },
  poidsSpecifiqueKgHl: { libelle: "Poids spécifique", unite: "kg/hl", decimales: 1 },
  proteinesPct: { libelle: "Protéines", unite: "%", decimales: 1 },
  germesPct: { libelle: "Germés", unite: "%", decimales: 1 },
  calibragePct: { libelle: "Calibrage", unite: "%", decimales: 0 },
  poidsCalibreKg: { libelle: "Poids calibré", unite: "kg", decimales: 0 },
  orgettesKg: { libelle: "Orgettes", unite: "kg", decimales: 0 },
  variete: { libelle: "Variété", unite: "", decimales: null },
  ergotPct: { libelle: "Ergot", unite: "%", decimales: 2 },
  grelePct: { libelle: "Grêle", unite: "%", decimales: 0 },
  observations: { libelle: "Observations", unite: "", decimales: null },
};

/** Décimales des tableaux de l'écran (maquette) : tonnage de l'onglet 1, tableau rendement 2. */
export const DECIMALES = { ongletT: 1, livreT: 2, surfaceHa: 2, rendementTHa: 2 } as const;

function mesuresConnues(mesures: readonly string[] | undefined): CleMesure[] {
  const choisies = new Set(mesures ?? []);
  return (Object.keys(MESURES) as (keyof typeof MESURES)[]).filter((m) => choisies.has(m)).map((m) => MESURES[m]);
}

/** Champs du formulaire Nouvelle / Modifier livraison, dans l'ordre, selon les mesures de la culture. */
export function champsDuFormulaire(mesuresDeLivraison: readonly string[] | undefined): CleChampLivraison[] {
  return [...BASE, ...mesuresConnues(mesuresDeLivraison), "observations"];
}

export type ElementDetail = { cle: CleChampLivraison; libelle: string; texte: string; aVerifier: boolean };

/**
 * Fenêtre « Voir le détail » : champs de la culture sauf Date et N° BL (dans le titre), avec unité.
 * Une mesure non prévue pour la culture mais remplie dans Airtable est montrée quand même (rien de caché).
 */
export function detailLivraison(l: LivraisonCalc, mesuresDeLivraison: readonly string[] | undefined): ElementDetail[] {
  const prevues = new Set<CleChampLivraison>(champsDuFormulaire(mesuresDeLivraison));
  const remplie = (k: CleChampLivraison) => l[k] !== undefined && l[k] !== "" && l[k] !== null;
  const ordre: CleChampLivraison[] = [...BASE, ...Object.values(MESURES), "observations"];
  return ordre
    .filter((k) => k !== "date" && k !== "numeroBl")
    .filter((k) => prevues.has(k) || remplie(k) || estAVerifier(l, k))
    .map((k) => {
      const d = CHAMPS_LIVRAISON[k];
      if (estAVerifier(l, k)) return { cle: k, libelle: d.libelle, texte: "à vérifier", aVerifier: true };
      const v = l[k];
      let t = "—";
      if (typeof v === "number" && d.decimales !== null) t = nombreFr(v, d.decimales) + (d.unite ? ` ${d.unite}` : "");
      else if (typeof v === "string" && v.trim()) t = v;
      return { cle: k, libelle: d.libelle, texte: t, aVerifier: false };
    });
}

/** Liste « Champ (facultatif) » du formulaire : « Aucun champ » + champs de la culture (« nom — 6,58 ha »). */
export function optionsChamp(assolementDeLaCulture: readonly AssolementCalc[]): { valeur: string; libelle: string }[] {
  return [
    { valeur: "", libelle: "Aucun champ" },
    ...[...assolementDeLaCulture].sort(parSurface).map((a) => ({
      valeur: a.id,
      libelle:
        (a.nomChamp ?? "à vérifier") + (a.surfaceHa !== undefined ? ` — ${nombreFr(a.surfaceHa, 2)} ha` : ""),
    })),
  ];
}

// ---------- Préremplissages (valeurs grises, modifiables) ----------

/** Poids net proposé = poids brut × (1 − impuretés %), arrondi au kg. Impuretés vides = 0. */
export function poidsNetPropose(brutKg: number | null, impuretesPct: number | null): number | null {
  return brutKg === null ? null : Math.round(brutKg * (1 - (impuretesPct ?? 0) / 100));
}

/** Poids calibré proposé = poids net × calibrage %, arrondi au kg. */
export function poidsCalibrePropose(netKg: number | null, calibragePct: number | null): number | null {
  return netKg === null || calibragePct === null ? null : Math.round((netKg * calibragePct) / 100);
}

/** Orgettes proposées = poids net − poids calibré. */
export function orgettesProposees(netKg: number | null, poidsCalibreKg: number | null): number | null {
  return netKg === null || poidsCalibreKg === null ? null : netKg - poidsCalibreKg;
}

export type SaisieLivraison = {
  poidsBrutKg: number | null;
  impuretesPct: number | null;
  poidsNetKg: number | null;
  calibragePct: number | null;
  poidsCalibreKg: number | null;
  orgettesKg: number | null;
};

type Calcules = { poidsNetKg: number | null; poidsCalibreKg: number | null; orgettesKg: number | null };

/**
 * Valeurs proposées (en gris) et valeurs retenues (tapées, sinon proposées : c'est ce qui est enregistré).
 * Enchaînement de la maquette : net → calibré (depuis le net retenu) → orgettes (net et calibré retenus).
 */
export function preremplir(s: SaisieLivraison): { proposees: Calcules; retenues: Calcules } {
  const netP = poidsNetPropose(s.poidsBrutKg, s.impuretesPct);
  const net = s.poidsNetKg ?? netP;
  const calP = poidsCalibrePropose(net, s.calibragePct);
  const cal = s.poidsCalibreKg ?? calP;
  const orgP = orgettesProposees(net, cal);
  return {
    proposees: { poidsNetKg: netP, poidsCalibreKg: calP, orgettesKg: orgP },
    retenues: { poidsNetKg: net, poidsCalibreKg: cal, orgettesKg: s.orgettesKg ?? orgP },
  };
}

/** Texte d'une case de nombre, sans espaces ni « € » final, signe moins ordinaire. */
const nettoyerNombre = (t: string | null | undefined) =>
  String(t ?? "")
    .replace(/\s/g, "")
    .replace(/€$/, "")
    .replace(/^\u2212/, "-");

/**
 * Nombre tapé à la française (« 12,5 », « 24 840 », « 12 500 € », « −5 ») ; vide ou illisible = null. La virgule est le
 * seul séparateur décimal : tout point est refusé (« 1.234 » serait ambigu ; décision du 15/12/2026).
 */
export function lireNombreFr(t: string | null | undefined): number | null {
  const s = nettoyerNombre(t);
  if (!/^-?\d+(,\d+)?$|^-?,\d+$/.test(s)) return null;
  return Number(s.replace(",", "."));
}

/** Nombre refusé à cause d'un point : message qui montre la bonne écriture ; null si le point n'est pas en cause. */
export function messagePoint(t: string | null | undefined): string | null {
  const s = nettoyerNombre(t);
  if (!s.includes(".")) return null;
  const sans = s.replace(/\./g, "");
  const virgule = s.replace(".", ",");
  const choix = /^-?\d+\.\d{3}$/.test(s) ? [sans, virgule] : /^-?\d*\.\d+$/.test(s) ? [virgule] : [sans];
  if (choix.some((x) => lireNombreFr(x) === null)) return null;
  return `Pas de point : écrivez ${choix.join(" ou ")}.`;
}

// ---------- Affichage ----------

/** Nombre au format français avec unité ; « — » si vide, « à vérifier » si imparfait. */
export function afficherNombre(c: Cellule, decimales: number, unite = ""): Affichage {
  if (c.aVerifier) return { texte: "à vérifier", etat: "a-verifier" };
  if (c.valeur === null) return { texte: "—", etat: "vide" };
  return { texte: nombreFr(c.valeur, decimales) + (unite ? ` ${unite}` : ""), etat: "normal" };
}
