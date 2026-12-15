/**
 * Écran Admin (maquette Admin.dc.html : onglets Parcellaire → Champs → Assolement → Cultures) et formulaires
 * Nouvelle / Modifier parcelle, Nouveau / Modifier champ : calculs d'affichage. TypeScript pur : ni React ni Airtable.
 * Surfaces en ha. Seule la surface PAC sert aux calculs ; la surface cadastre est informative (decisions.md 27/11).
 *
 * Rappels du modèle (schema.md) : Parcellaire = toutes campagnes ; Champs = une ligne par champ × campagne (le Nom
 * identifie le même champ d'une année à l'autre) ; Assolement = champ × culture d'une campagne, Σ par champ = surface
 * PAC du champ ; Σ de la campagne = Σ surfaces des champs (`Campagnes.Écart assolement` = 0).
 *
 * API de l'écran :
 * - `construireAdmin({ campagneId, campagnes, parcelles, champs, assolement, cultures })` → les quatre onglets.
 *   Entrées : TOUTES les campagnes, parcelles, champs (toutes campagnes : colonne « Campagnes », liens des parcelles)
 *   et cultures ; l'assolement de LA campagne affichée (`Campagnes.Assolement`).
 *   · `parcellaire` : « N parcelles · X ha », lieux-dits (boutons) avec leurs parcelles, `lieuDitParDefaut`.
 *   · `champs` : champs de la campagne (nom, parcelles, surface PAC, campagnes du même nom), total.
 *   · `assolement` : titre, lignes (ordre des cultures, puis surface décroissante), listes Champ / Culture, contrôle.
 *   · `cultures` : lignes (ordre), « k / n », texte « Champs de la livraison », Modifier possible ou non.
 * - `controleSurfaces(champsDeLaCampagne, lignes)` → contrôle de l'assolement (à rappeler à chaque modification
 *   de l'onglet) : totaux, écart, bouton « ✓ Contrôle des surfaces OK / ✗ … pas OK », champs à vérifier, erreurs
 *   par ligne (champ hors campagne, culture, surface vide ou 0, doublon champ × culture).
 * - `optionsCultureAssolement(cultures, cultureCourante)` ; `cleAssolement(champ, année, culture)`.
 * - Suppressions (pures) : `suppressionParcelle`, `suppressionChamp`, `suppressionLigneAssolement`,
 *   `suppressionCulture` → `{ possible, raison, confirmation }`.
 * - Cultures : `texteChampsLivraison(culture)`, `TOUJOURS_DEMANDES`, `MESURES_LIVRAISON`, `PALETTE_CULTURES`,
 *   `couleurProposee(cultures)`, `ordreNouvelleCulture(cultures)`, `erreursCulture(saisie, cultures)`.
 * API des formulaires :
 * - Parcelle : `lieuxDits(parcelles)`, `NOUVEAU_LIEU_DIT`, `erreursParcelle(saisie, parcelles, parcelleId?)`,
 *   `parcelleAEcrire(saisie)`, `parcellePourFormulaire(parcelle)`.
 * - Champ : `parcellesChoisies(...)` (libellés « ZC 22 · En Combe Martin · 18,552 ha (partagée) »),
 *   `optionsParcelles(..., recherche)` (« déjà dans : … »), `surfaceProposee(...)` (gris), `erreursChamp(...)`,
 *   `surfaceRetenue(saisie, proposee)`, `champPourFormulaire(champ)`.
 * - `bandeauErreursAdmin(n)` : « 2 erreurs : corrigez les cases en rouge. » (maquettes Admin).
 * - Affichage : `afficherSurface(c)` (2 déc.), `afficherSurfaceParcelle(c)` (3 à 4 déc.), `texteHa(x)`.
 *
 * Données imparfaites (convention de livraisons.ts) : une valeur « à vérifier » donne `{ valeur: null, aVerifier:
 * true }` et rend « à vérifier » les totaux qui en dépendent. Un lien vide n'est jamais supposé rempli. Rien ne plante.
 */
import { normaliser } from "./achats";
import { nombreFr, type Affichage } from "./format";
import {
  afficherNombre,
  CHAMPS_LIVRAISON,
  champsDuFormulaire,
  dateFr,
  estAVerifier,
  lireNombreFr,
  messagePoint,
  MESURES,
  nombre,
  parOrdre,
  somme,
  type Cellule,
  type ChampsAVerifier,
  type Texte,
} from "./livraisons";

export type { Cellule, Texte };
export { lireNombreFr };

// ---------- Entrées (mêmes clés que les schémas de lecture, pour pouvoir les étaler) ----------

export type CampagneAdminCalc = { id: string; nom?: string; anneeDeRecolte?: number };

export type ParcelleCalc = ChampsAVerifier & {
  id: string;
  section?: string;
  lieuDit?: string;
  commune?: string;
  surfacePacHa?: number;
  surfaceCadastreHa?: number;
  proprietaire?: string;
  /** ISO aaaa-mm-jj. */
  finDeBail?: string;
  /** `Parcellaire.Nb champs` (count, toutes campagnes). */
  nbChamps?: number;
  /** Lien Champs (toutes campagnes). */
  champs?: readonly string[];
  note?: string;
};

export type ChampCalc = ChampsAVerifier & {
  id: string;
  nom?: string;
  campagne?: string;
  parcelles?: readonly string[];
  surfacePacHa?: number;
  assolement?: readonly string[];
  nbAssolements?: number;
  livraisons?: readonly string[];
  note?: string;
};

export type AssolementAdminCalc = ChampsAVerifier & {
  id: string;
  cle?: string;
  champ?: string;
  campagne?: string;
  culture?: string;
  surfaceHa?: number;
  livraisons?: readonly string[];
};

export type CultureAdminCalc = ChampsAVerifier & {
  id: string;
  nom?: string;
  ordre?: number;
  couleur?: string;
  affichee?: boolean;
  /** Décochée = Jachère : pas de livraison, pas de bouton Modifier. */
  seLivre?: boolean;
  mesuresDeLivraison?: readonly string[];
  assolement?: readonly string[];
  synthese?: readonly string[];
};

// ---------- Outils ----------

const aVerif: Cellule = { valeur: null, aVerifier: true };
const texte = (valeur: string | null | undefined): Texte => ({ valeur: valeur?.trim() || null, aVerifier: false });
const texteAVerif: Texte = { valeur: null, aVerifier: true };

/** Écart de surface toléré (maquette : 0,005 ha). */
export const TOLERANCE_HA = 0.005;

/** Texte obligatoire (nom, section) : vide = « à vérifier ». */
function texteObligatoire<T extends ChampsAVerifier>(x: T, cle: keyof T & string): Texte {
  const v = x[cle];
  return estAVerifier(x, cle) || typeof v !== "string" || !v.trim() ? texteAVerif : texte(v);
}

/** Surface obligatoire et > 0 (PAC d'une parcelle ou d'un champ, surface d'assolement) : sinon « à vérifier ». */
function surfaceObligatoire<T extends ChampsAVerifier>(x: T, cle: keyof T & string): Cellule {
  const c = nombre(x, cle);
  return c.valeur !== null && c.valeur > 0 ? c : aVerif;
}

const parTexte = (a: string, b: string) => a.localeCompare(b, "fr", { numeric: true });
const nomOuVide = (t: Texte) => t.valeur ?? "";

/** « 7,83 » : surfaces de l'admin (2 décimales). */
export const texteHa = (x: number) => nombreFr(x, 2);

/** Surface à 2 décimales (champs, assolement, totaux) ; « — » vide ; « à vérifier ». */
export const afficherSurface = (c: Cellule): Affichage => afficherNombre(c, 2);

/** Surface d'une parcelle : 3 décimales comme la maquette, 4 si la donnée en a 4 (rien d'arrondi en silence). */
export function afficherSurfaceParcelle(c: Cellule): Affichage {
  if (c.aVerifier) return { texte: "à vérifier", etat: "a-verifier" };
  if (c.valeur === null) return { texte: "—", etat: "vide" };
  return {
    texte: c.valeur.toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 4 }),
    etat: "normal",
  };
}

/** Libellé d'une part de parcelle dans le formulaire Champ (maquette : 2 à 3 décimales). */
const texteHaParcelle = (x: number) =>
  x.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 3 });

// ---------- Suppressions interdites ----------

export type Suppression = {
  possible: boolean;
  /** Pourquoi « Supprimer » est grisé (sous le bouton) ; null si possible. */
  raison: string | null;
  /** Question de la confirmation « Oui, supprimer / Non, garder ». */
  confirmation: string;
};

const liens = (l: readonly string[] | undefined) => l?.length ?? 0;

/**
 * Parcelle : supprimable seulement si elle n'est rattachée à AUCUN champ, toutes campagnes confondues
 * (`Nb champs` = 0 et lien vide : le plus prudent des deux). Raison : champs de la campagne affichée, sinon
 * « un champ d'une autre campagne ».
 */
export function suppressionParcelle(
  p: ParcelleCalc,
  nomsChampsDeLaCampagne: readonly string[] = [],
): Suppression {
  const section = p.section?.trim() || "sans section";
  const nb = Math.max(liens(p.champs), estAVerifier(p, "nbChamps") ? 1 : (p.nbChamps ?? 0));
  const raison =
    nb === 0
      ? null
      : nomsChampsDeLaCampagne.length
        ? `Rattachée au champ ${nomsChampsDeLaCampagne.join(", ")}`
        : "Rattachée à un champ d’une autre campagne";
  return {
    possible: nb === 0,
    raison,
    confirmation: `Supprimer la parcelle ${section} ? Elle n’est rattachée à aucun champ.`,
  };
}

/**
 * Champ (une ligne de campagne) : interdit s'il est dans l'assolement (`Nb assolements` > 0 ou lien), ou si des
 * livraisons y sont rattachées (lien `Champs.Livraisons` : choix prudent, rien ne doit rester orphelin).
 */
export function suppressionChamp(c: ChampCalc): Suppression {
  const nom = c.nom?.trim() || "sans nom";
  const assol = Math.max(liens(c.assolement), estAVerifier(c, "nbAssolements") ? 1 : (c.nbAssolements ?? 0));
  const raison = assol > 0 ? "Utilisé dans l’assolement" : liens(c.livraisons) > 0 ? "Des livraisons y sont rattachées" : null;
  return {
    possible: raison === null,
    raison,
    confirmation: `Supprimer le champ ${nom} ? Ses parcelles restent dans le parcellaire.`,
  };
}

/** Ligne d'assolement (« Retirer ») : interdit si des livraisons y sont rattachées (choix prudent, hors maquette). */
export function suppressionLigneAssolement(a: Pick<AssolementAdminCalc, "livraisons">): Suppression {
  const n = liens(a.livraisons);
  return {
    possible: n === 0,
    raison: n ? `${n} ${n > 1 ? "livraisons y sont rattachées" : "livraison y est rattachée"}` : null,
    confirmation: "Retirer cette ligne de l'assolement ?",
  };
}

/**
 * Culture : interdit si elle est dans un assolement ou une ligne Synthèse (toutes campagnes). La maquette n'a pas
 * de bouton Supprimer pour les cultures : règle fournie pour l'admin, « Masquée » reste le geste normal.
 */
export function suppressionCulture(c: CultureAdminCalc): Suppression {
  const nom = c.nom?.trim() || "sans nom";
  const raison =
    liens(c.assolement) > 0
      ? "Utilisée dans l’assolement"
      : liens(c.synthese) > 0
        ? "Utilisée dans le compte d’exploitation"
        : null;
  return { possible: raison === null, raison, confirmation: `Supprimer la culture ${nom} ?` };
}

// ---------- Onglet Parcellaire ----------

export type LigneParcelle = {
  id: string;
  section: Texte;
  commune: Texte;
  surfacePacHa: Cellule;
  /** Informative : vide = « — » (pas « à vérifier »). */
  surfaceCadastreHa: Cellule;
  proprietaire: string;
  /** jj/mm/aaaa ; null = pas de fin de bail (« — »). */
  finDeBail: Texte;
  /** Champs de la campagne affichée qui contiennent la parcelle. */
  champs: string[];
  /** Colonne « Champ » : « Combe Martin » ou « — (aucun) ». */
  texteChamps: string;
  suppression: Suppression;
  source: ParcelleCalc;
};

export type LieuDit = {
  /** null = parcelle sans lieu-dit (« à vérifier »), groupe placé en dernier. */
  nom: string | null;
  aVerifier: boolean;
  parcelles: LigneParcelle[];
};

export type OngletParcellaire = {
  nbParcelles: number;
  /** Σ surfaces PAC de TOUTES les parcelles (maquette). */
  surfacePacTotaleHa: Cellule;
  /** Sous-titre « 39 parcelles · 88,66 ha ». */
  sousTitre: string;
  lieuxDits: LieuDit[];
  lieuDitParDefaut: string | null;
};

function ongletParcellaire(parcelles: readonly ParcelleCalc[], nomsParParcelle: Map<string, string[]>): OngletParcellaire {
  const lignes = parcelles.map((p): LigneParcelle => {
    const champs = nomsParParcelle.get(p.id) ?? [];
    const bail = estAVerifier(p, "finDeBail") ? texteAVerif : texte(p.finDeBail);
    return {
      id: p.id,
      section: texteObligatoire(p, "section"),
      commune: texteObligatoire(p, "commune"),
      surfacePacHa: surfaceObligatoire(p, "surfacePacHa"),
      surfaceCadastreHa: nombre(p, "surfaceCadastreHa"),
      proprietaire: p.proprietaire?.trim() ?? "",
      finDeBail: dateFr(bail),
      champs,
      texteChamps: champs.length ? champs.join(", ") : "— (aucun)",
      suppression: suppressionParcelle(p, champs),
      source: p,
    };
  });

  const groupes = new Map<string | null, LigneParcelle[]>();
  for (const l of lignes) {
    const ld = estAVerifier(l.source, "lieuDit") ? null : l.source.lieuDit?.trim() || null;
    groupes.set(ld, [...(groupes.get(ld) ?? []), l]);
  }
  const lieuxDits = [...groupes.entries()]
    .map(([nom, ps]): LieuDit => ({
      nom,
      aVerifier: nom === null,
      parcelles: ps.sort((a, b) => parTexte(nomOuVide(a.section), nomOuVide(b.section)) || a.id.localeCompare(b.id)),
    }))
    .sort((a, b) => (a.nom === null ? 1 : b.nom === null ? -1 : parTexte(a.nom, b.nom)));

  const total = somme(lignes.map((l) => l.surfacePacHa));
  const n = parcelles.length;
  return {
    nbParcelles: n,
    surfacePacTotaleHa: total,
    sousTitre: `${n} ${n > 1 ? "parcelles" : "parcelle"} · ${total.aVerifier ? "à vérifier" : texteHa(total.valeur ?? 0)} ha`,
    lieuxDits,
    lieuDitParDefaut: lieuxDits[0]?.nom ?? null,
  };
}

// ---------- Onglet Champs ----------

export type LigneChamp = {
  id: string;
  nom: Texte;
  /** Sections des parcelles (ordre naturel) ; « à vérifier » pour un lien vers une parcelle inconnue. */
  parcelles: string[];
  surfacePacHa: Cellule;
  /** Campagnes où un champ du même nom existe (ordre chronologique). */
  campagnes: string[];
  /** Les mêmes, en plages : « 2013 / 2014 → 2026 / 2027 ». */
  texteCampagnes: string;
  suppression: Suppression;
  source: ChampCalc;
};

export type OngletChamps = {
  lignes: LigneChamp[];
  /** « Total des champs de la campagne » = Σ surfaces PAC. */
  totalHa: Cellule;
};

/** Plages de campagnes consécutives (année de récolte) : « 2013 / 2014 → 2016 / 2017, 2018 / 2019 ». */
export function resumerCampagnes(campagnes: readonly CampagneAdminCalc[]): string {
  const c = [...campagnes].sort((a, b) => (a.anneeDeRecolte ?? 0) - (b.anneeDeRecolte ?? 0) || parTexte(a.nom ?? "", b.nom ?? ""));
  const plages: CampagneAdminCalc[][] = [];
  for (const x of c) {
    const der = plages.at(-1)?.at(-1);
    const suite = der?.anneeDeRecolte !== undefined && x.anneeDeRecolte === der.anneeDeRecolte + 1;
    if (suite) plages.at(-1)!.push(x);
    else plages.push([x]);
  }
  const nom = (x: CampagneAdminCalc) => x.nom ?? "à vérifier";
  return plages.map((p) => (p.length > 1 ? `${nom(p[0])} → ${nom(p.at(-1)!)}` : nom(p[0]))).join(", ");
}

// ---------- Onglet Assolement : contrôle ----------

/** Une ligne de l'onglet telle qu'éditée (IDs ; surface lue avec `lireNombreFr`, null si vide ou illisible). */
export type LigneAssolementSaisie = { champId: string | null; cultureId: string | null; surfaceHa: number | null };

export type ErreurLigneAssolement = "champ" | "culture" | "surface" | "doublon";

export const MESSAGES_ASSOLEMENT: Record<ErreurLigneAssolement, string> = {
  champ: "Ce champ n’est pas déclaré sur la campagne.",
  culture: "Choisissez une culture.",
  surface: "La surface ne peut pas être vide ou à 0.",
  doublon: "Ce champ a déjà cette culture.",
};

export type ControleSurfaces = {
  totalAssolementHa: Cellule;
  totalChampsHa: Cellule;
  /** Assolement − champs. */
  ecartHa: Cellule;
  /** Écart nul (± 0,005 ha), aucun champ en écart, aucune ligne en erreur. */
  ok: boolean;
  /** Bouton : « ✓ Contrôle des surfaces OK » / « ✗ Contrôle des surfaces pas OK ». */
  libelle: string;
  /** « Écart : 0,00 ha ». */
  message: string;
  /** « Courrières 2,09 : 1,50 ha en culture pour 2,09 ha de champ » (champs de la campagne, ordre des noms). */
  champsAVerifier: string[];
  /** Erreurs par ligne (même ordre que l'entrée) ; [] = ligne correcte. */
  erreursLignes: ErreurLigneAssolement[][];
};

export type ChampDeCampagne = { id: string; nom: Texte; surfacePacHa: Cellule };

/**
 * Contrôle de l'onglet Assolement (maquette) : Σ assolement = Σ surfaces PAC des champs de la campagne, et pour
 * chaque champ Σ de ses cultures = sa surface. Une ligne vers un champ hors campagne ou sans surface lisible est en
 * erreur (sa surface compte quand même dans le total, comme la maquette).
 */
export function controleSurfaces(
  champs: readonly ChampDeCampagne[],
  lignes: readonly LigneAssolementSaisie[],
  culturesConnues?: ReadonlySet<string>,
): ControleSurfaces {
  const ids = new Set(champs.map((c) => c.id));
  const vus = new Map<string, number>();
  const erreursLignes = lignes.map((l) => {
    const e: ErreurLigneAssolement[] = [];
    if (!l.champId || !ids.has(l.champId)) e.push("champ");
    if (!l.cultureId || (culturesConnues && !culturesConnues.has(l.cultureId))) e.push("culture");
    if (l.surfaceHa === null || !(l.surfaceHa > 0)) e.push("surface");
    if (l.champId && l.cultureId) {
      const k = `${l.champId}|${l.cultureId}`;
      vus.set(k, (vus.get(k) ?? 0) + 1);
    }
    return e;
  });
  lignes.forEach((l, i) => {
    if (l.champId && l.cultureId && (vus.get(`${l.champId}|${l.cultureId}`) ?? 0) > 1) erreursLignes[i].push("doublon");
  });

  const haLigne = (l: LigneAssolementSaisie) => l.surfaceHa ?? 0;
  const totalAssolementHa: Cellule = { valeur: lignes.reduce((a, l) => a + haLigne(l), 0), aVerifier: false };
  const totalChampsHa = somme(champs.map((c) => c.surfacePacHa));
  const ecartHa: Cellule = totalChampsHa.aVerifier
    ? aVerif
    : { valeur: (totalAssolementHa.valeur ?? 0) - (totalChampsHa.valeur ?? 0), aVerifier: false };
  const ecartNul = ecartHa.valeur !== null && Math.abs(ecartHa.valeur) < TOLERANCE_HA;

  const champsAVerifier = [...champs]
    .sort((a, b) => parTexte(nomOuVide(a.nom), nomOuVide(b.nom)))
    .flatMap((c) => {
      const s = lignes.filter((l) => l.champId === c.id).reduce((a, l) => a + haLigne(l), 0);
      const nom = c.nom.valeur ?? "Champ sans nom";
      if (c.surfacePacHa.valeur === null) return [`${nom} : surface du champ à vérifier`];
      return Math.abs(s - c.surfacePacHa.valeur) >= TOLERANCE_HA
        ? [`${nom} : ${texteHa(s)} ha en culture pour ${texteHa(c.surfacePacHa.valeur)} ha de champ`]
        : [];
    });

  const ok = ecartNul && champsAVerifier.length === 0 && erreursLignes.every((e) => e.length === 0);
  return {
    totalAssolementHa,
    totalChampsHa,
    ecartHa,
    ok,
    libelle: ok ? "✓ Contrôle des surfaces OK" : "✗ Contrôle des surfaces pas OK",
    // Zéro affiché sans signe (−0,00 après une soustraction de flottants).
    message: `Écart : ${ecartHa.valeur === null ? "à vérifier" : texteHa(ecartNul ? 0 : ecartHa.valeur)} ha`,
    champsAVerifier,
    erreursLignes,
  };
}

/** Clé d'une ligne d'assolement (CLAUDE.md §4) : « Combe Martin-2025-Blé ». */
export const cleAssolement = (nomChamp: string, anneeDeRecolte: number, nomCulture: string) =>
  `${nomChamp.trim()}-${anneeDeRecolte}-${nomCulture.trim()}`;

// ---------- Onglet Assolement ----------

export type OptionListe = { valeur: string; libelle: string; couleur?: string };

/**
 * Liste « Culture » d'une ligne : cultures affichées (ordre), plus la culture de la ligne si elle est masquée ou
 * inconnue (une ligne existante garde sa valeur, rien n'est changé en silence).
 */
export function optionsCultureAssolement(
  cultures: readonly CultureAdminCalc[],
  cultureCourante?: string | null,
): OptionListe[] {
  const opts = [...cultures]
    .filter((c) => c.affichee !== false || c.id === cultureCourante)
    .sort(parOrdre)
    .map((c) => ({ valeur: c.id, libelle: c.nom?.trim() || "à vérifier", couleur: c.couleur ?? "#6B7280" }));
  if (cultureCourante && !cultures.some((c) => c.id === cultureCourante))
    opts.push({ valeur: cultureCourante, libelle: "à vérifier", couleur: "#6B7280" });
  return opts;
}

export type LigneAssolement = {
  id: string;
  champId: string | null;
  /** Nom du champ ; « à vérifier » si le champ n'est pas une ligne Champs de la campagne. */
  champ: Texte;
  cultureId: string | null;
  culture: Texte;
  couleur: string;
  surfaceHa: Cellule;
  /** Ligne en erreur (fond rouge de la maquette). */
  aVerifier: boolean;
  erreurs: ErreurLigneAssolement[];
  suppression: Suppression;
  source: AssolementAdminCalc;
};

export type OngletAssolement = {
  /** « Assolement — campagne 2024 / 2025 (récolte 2025) ». */
  titre: string;
  lignes: LigneAssolement[];
  /** Liste « Champ » : champs de la campagne, ordre des noms. */
  optionsChamp: OptionListe[];
  /** Liste « Culture » pour une nouvelle ligne (cultures affichées). */
  optionsCulture: OptionListe[];
  /** Champs de la campagne pour `controleSurfaces` (à rappeler après chaque modification). */
  champsDeLaCampagne: ChampDeCampagne[];
  controle: ControleSurfaces;
};

// ---------- Onglet Cultures ----------

/** Mesures possibles en plus des champs de base, dans l'ordre (options de `Cultures.Mesures de livraison`). */
export const MESURES_LIVRAISON = Object.keys(MESURES) as (keyof typeof MESURES)[];

const libellesLivraison = (mesures: readonly string[] | undefined) =>
  champsDuFormulaire(mesures).map((k) => CHAMPS_LIVRAISON[k].libelle);

/** « Toujours demandés : Date · N° BL · Poids brut · Impuretés · Poids net · Humidité · Observations ». */
export const TOUJOURS_DEMANDES = libellesLivraison([]).join(" · ");

/** Colonne « Champs de la livraison » : « Pas de livraison » (ne se livre pas) ou champs de base + mesures. */
export function texteChampsLivraison(c: Pick<CultureAdminCalc, "seLivre" | "mesuresDeLivraison">): string {
  return c.seLivre === false ? "Pas de livraison" : libellesLivraison(c.mesuresDeLivraison).join(" · ");
}

export type LigneCulture = {
  id: string;
  nom: Texte;
  couleur: string;
  /** « Affichée » (proposée dans l'assolement) ; « Masquée » sinon. */
  affichee: boolean;
  seLivre: boolean;
  /** Mesures cochées connues, dans l'ordre (pour les cases du bouton Modifier). */
  mesures: string[];
  texteLivraison: string;
  /** Bouton « Modifier » (champs de la livraison) : pas pour une culture qui ne se livre pas (Jachère). */
  modifiable: boolean;
  suppression: Suppression;
  source: CultureAdminCalc;
};

export type OngletCultures = {
  lignes: LigneCulture[];
  nbAffichees: number;
  nbTotal: number;
  /** « 8 / 9 affichées dans l'assolement ». */
  sousTitre: string;
};

function ongletCultures(cultures: readonly CultureAdminCalc[]): OngletCultures {
  const lignes = [...cultures].sort(parOrdre).map((c): LigneCulture => {
    const connues = new Set(c.mesuresDeLivraison ?? []);
    return {
      id: c.id,
      nom: texteObligatoire(c, "nom"),
      couleur: c.couleur ?? "#6B7280",
      affichee: c.affichee !== false,
      seLivre: c.seLivre !== false,
      mesures: MESURES_LIVRAISON.filter((m) => connues.has(m)),
      texteLivraison: texteChampsLivraison(c),
      modifiable: c.seLivre !== false,
      suppression: suppressionCulture(c),
      source: c,
    };
  });
  const nbAffichees = lignes.filter((l) => l.affichee).length;
  return {
    lignes,
    nbAffichees,
    nbTotal: lignes.length,
    sousTitre: `${nbAffichees} / ${lignes.length} affichées dans l'assolement`,
  };
}

/** 10 couleurs proposées pour une nouvelle culture (maquette, decisions.md 28/11). */
export const PALETTE_CULTURES = [
  "#0891B2", "#EA580C", "#65A30D", "#DB2777", "#7C3AED", "#0F766E", "#B45309", "#4338CA", "#BE123C", "#047857",
] as const;

/** Couleur cochée par défaut : la première de la palette qu'aucune culture n'a déjà (sinon la première). */
export function couleurProposee(cultures: readonly Pick<CultureAdminCalc, "couleur">[]): string {
  const prises = new Set(cultures.map((c) => c.couleur?.toUpperCase()));
  return PALETTE_CULTURES.find((c) => !prises.has(c)) ?? PALETTE_CULTURES[0];
}

/** Ordre d'une nouvelle culture : après la dernière culture, avant la Jachère (ordre 99). */
export function ordreNouvelleCulture(cultures: readonly Pick<CultureAdminCalc, "ordre">[]): number {
  const ordres = cultures.map((c) => c.ordre).filter((o): o is number => typeof o === "number" && o < 99);
  return Math.min(98, (ordres.length ? Math.max(...ordres) : 0) + 1);
}

export type ErreurCulture = "nom" | "nomDejaPris";

export const MESSAGES_CULTURE: Record<ErreurCulture, string> = {
  nom: "Indiquez le nom de la culture.",
  nomDejaPris: "Cette culture existe déjà.",
};

/** « Ajouter la culture » : nom obligatoire, différent des cultures existantes (sans tenir compte des accents). */
export function erreursCulture(saisie: { nom: string }, cultures: readonly Pick<CultureAdminCalc, "nom">[]): ErreurCulture[] {
  const nom = normaliser(saisie.nom.trim());
  if (!nom) return ["nom"];
  return cultures.some((c) => normaliser(c.nom?.trim() ?? "") === nom) ? ["nomDejaPris"] : [];
}

// ---------- Écran ----------

export type EcranAdmin = {
  campagne: { id: string | null; nom: string | null; anneeDeRecolte: number | null };
  parcellaire: OngletParcellaire;
  champs: OngletChamps;
  assolement: OngletAssolement;
  cultures: OngletCultures;
};

export function construireAdmin(entree: {
  campagneId: string | null;
  campagnes: readonly CampagneAdminCalc[];
  parcelles: readonly ParcelleCalc[];
  /** Tous les champs (toutes campagnes). */
  champs: readonly ChampCalc[];
  /** Assolement de la campagne affichée. */
  assolement: readonly AssolementAdminCalc[];
  cultures: readonly CultureAdminCalc[];
}): EcranAdmin {
  const campagne = entree.campagnes.find((c) => c.id === entree.campagneId);
  const campagnesParId = new Map(entree.campagnes.map((c) => [c.id, c]));
  const parcellesParId = new Map(entree.parcelles.map((p) => [p.id, p]));
  const culturesParId = new Map(entree.cultures.map((c) => [c.id, c]));

  const champsCampagne = entree.campagneId
    ? entree.champs.filter((c) => c.campagne === entree.campagneId && !estAVerifier(c, "campagne"))
    : [];

  // Colonne « Champ » du parcellaire : champs de la campagne affichée (lien Champs.Parcelles).
  const nomsParParcelle = new Map<string, string[]>();
  for (const c of [...champsCampagne].sort((a, b) => parTexte(a.nom ?? "", b.nom ?? ""))) {
    for (const p of c.parcelles ?? [])
      nomsParParcelle.set(p, [...(nomsParParcelle.get(p) ?? []), c.nom?.trim() || "à vérifier"]);
  }

  // Campagnes d'un même nom de champ.
  const campagnesParNom = new Map<string, CampagneAdminCalc[]>();
  for (const c of entree.champs) {
    const k = c.nom?.trim();
    const camp = c.campagne ? campagnesParId.get(c.campagne) : undefined;
    if (k && camp) campagnesParNom.set(k, [...(campagnesParNom.get(k) ?? []), camp]);
  }

  const lignesChamps = champsCampagne
    .map((c): LigneChamp => {
      const camps = [...new Set(campagnesParNom.get(c.nom?.trim() ?? "") ?? [])].sort(
        (a, b) => (a.anneeDeRecolte ?? 0) - (b.anneeDeRecolte ?? 0),
      );
      return {
        id: c.id,
        nom: texteObligatoire(c, "nom"),
        parcelles: (c.parcelles ?? [])
          .map((id) => parcellesParId.get(id)?.section?.trim() || "à vérifier")
          .sort(parTexte),
        surfacePacHa: surfaceObligatoire(c, "surfacePacHa"),
        campagnes: camps.map((k) => k.nom ?? "à vérifier"),
        texteCampagnes: resumerCampagnes(camps),
        suppression: suppressionChamp(c),
        source: c,
      };
    })
    .sort((a, b) => parTexte(nomOuVide(a.nom), nomOuVide(b.nom)) || a.id.localeCompare(b.id));

  const champsDeLaCampagne: ChampDeCampagne[] = lignesChamps.map((l) => ({
    id: l.id,
    nom: l.nom,
    surfacePacHa: l.surfacePacHa,
  }));
  const nomChamp = new Map(lignesChamps.map((l) => [l.id, l.nom]));

  // Lignes d'assolement : ordre des cultures, puis surface décroissante, puis nom du champ (maquette).
  const assol = [...entree.assolement].sort((a, b) => {
    const ca = a.culture ? culturesParId.get(a.culture) : undefined;
    const cb = b.culture ? culturesParId.get(b.culture) : undefined;
    return (
      parOrdre(ca ?? { ordre: 1000 }, cb ?? { ordre: 1000 }) ||
      (b.surfaceHa ?? 0) - (a.surfaceHa ?? 0) ||
      parTexte(nomOuVide(nomChamp.get(a.champ ?? "") ?? texteAVerif), nomOuVide(nomChamp.get(b.champ ?? "") ?? texteAVerif))
    );
  });
  const saisies: LigneAssolementSaisie[] = assol.map((a) => ({
    champId: estAVerifier(a, "champ") ? null : (a.champ ?? null),
    cultureId: estAVerifier(a, "culture") ? null : (a.culture ?? null),
    surfaceHa: estAVerifier(a, "surfaceHa") ? null : (a.surfaceHa ?? null),
  }));
  const controle = controleSurfaces(champsDeLaCampagne, saisies, new Set(culturesParId.keys()));
  const lignesAssolement = assol.map((a, i): LigneAssolement => {
    const s = saisies[i];
    const cu = s.cultureId ? culturesParId.get(s.cultureId) : undefined;
    const erreurs = controle.erreursLignes[i];
    return {
      id: a.id,
      champId: s.champId,
      champ: (s.champId && nomChamp.get(s.champId)) || texteAVerif,
      cultureId: s.cultureId,
      culture: cu ? texteObligatoire(cu, "nom") : texteAVerif,
      couleur: cu?.couleur ?? "#6B7280",
      surfaceHa: surfaceObligatoire(a, "surfaceHa"),
      aVerifier: erreurs.length > 0,
      erreurs,
      suppression: suppressionLigneAssolement(a),
      source: a,
    };
  });

  const nomCamp = campagne?.nom ?? null;
  return {
    campagne: { id: campagne?.id ?? null, nom: nomCamp, anneeDeRecolte: campagne?.anneeDeRecolte ?? null },
    parcellaire: ongletParcellaire(entree.parcelles, nomsParParcelle),
    champs: { lignes: lignesChamps, totalHa: somme(lignesChamps.map((l) => l.surfacePacHa)) },
    assolement: {
      titre:
        `Assolement — campagne ${nomCamp ?? "à vérifier"}` +
        (campagne?.anneeDeRecolte ? ` (récolte ${campagne.anneeDeRecolte})` : ""),
      lignes: lignesAssolement,
      optionsChamp: lignesChamps.map((l) => ({ valeur: l.id, libelle: l.nom.valeur ?? "à vérifier" })),
      optionsCulture: optionsCultureAssolement(entree.cultures),
      champsDeLaCampagne,
      controle,
    },
    cultures: ongletCultures(entree.cultures),
  };
}

// ---------- Formulaires : commun ----------

/** Bandeau rouge des formulaires Admin (maquettes) ; null sans erreur. */
export function bandeauErreursAdmin(nbErreurs: number): string | null {
  if (!nbErreurs) return null;
  return `${nbErreurs} ${nbErreurs > 1 ? "erreurs" : "erreur"} : corrigez les cases en rouge.`;
}

/** Surface tapée : vide = null ; illisible, 0 ou négative = erreur. */
function surfaceTapee(t: string): { valeur: number | null; erreur: boolean } {
  if (!t.trim()) return { valeur: null, erreur: false };
  const v = lireNombreFr(t);
  return { valeur: v, erreur: v === null || !(v > 0) };
}

// ---------- Formulaire Parcelle ----------

/** Valeur de la liste « Lieu-dit » pour « + Nouveau lieu-dit ». */
export const NOUVEAU_LIEU_DIT = "__new";

/** Liste « Lieu-dit » : lieux-dits existants, sans doublon, ordre alphabétique. */
export function lieuxDits(parcelles: readonly Pick<ParcelleCalc, "lieuDit">[]): string[] {
  return [...new Set(parcelles.map((p) => p.lieuDit?.trim()).filter((x): x is string => !!x))].sort(parTexte);
}

export type SaisieParcelle = {
  /** Lieu-dit choisi, "" ou `NOUVEAU_LIEU_DIT`. */
  lieuDit: string;
  nouveauLieuDit: string;
  section: string;
  commune: string;
  surfacePac: string;
  surfaceCadastre: string;
  proprietaire: string;
  /** ISO ou "". */
  finDeBail: string;
};

export type CaseParcelle = "lieuDit" | "nouveauLieuDit" | "section" | "commune" | "surfacePac" | "surfaceCadastre";

/**
 * Erreurs au clic sur Enregistrer (maquettes Nouvelle / Modifier parcelle) : lieu-dit, nom du nouveau lieu-dit,
 * section, commune, surface PAC vide, à 0 ou illisible. Surface cadastre, propriétaire et fin de bail facultatifs.
 * En plus de la maquette : section déjà utilisée par une autre parcelle (la section est la clé de la table).
 * Renvoie le message de chaque case en rouge.
 */
export function erreursParcelle(
  s: SaisieParcelle,
  parcelles: readonly Pick<ParcelleCalc, "id" | "section">[] = [],
  parcelleId?: string,
): Partial<Record<CaseParcelle, string>> {
  const e: Partial<Record<CaseParcelle, string>> = {};
  if (!s.lieuDit) e.lieuDit = "Choisissez un lieu-dit.";
  if (s.lieuDit === NOUVEAU_LIEU_DIT && !s.nouveauLieuDit.trim()) e.nouveauLieuDit = "Indiquez le nom du lieu-dit.";
  // Accents, majuscules et TOUS les espaces ignorés : « ZC22 » = « ZC 22 ».
  const cleSection = (t: string | undefined) => normaliser(t ?? "").replace(/\s+/g, "");
  const sec = cleSection(s.section);
  if (!sec) e.section = "Indiquez la section.";
  else if (parcelles.some((p) => p.id !== parcelleId && cleSection(p.section) === sec))
    e.section = "Cette section existe déjà.";
  if (!s.commune.trim()) e.commune = "Indiquez la commune.";
  const pac = surfaceTapee(s.surfacePac);
  if (pac.valeur === null || pac.erreur) e.surfacePac = messagePoint(s.surfacePac) ?? "La surface ne peut pas être vide ou à 0.";
  // Surface cadastre facultative (informative ; Nardis, 14/12) : refusée seulement si tapée et illisible ou ≤ 0.
  if (surfaceTapee(s.surfaceCadastre).erreur) e.surfaceCadastre = messagePoint(s.surfaceCadastre) ?? "La surface ne peut pas être à 0.";
  return e;
}

/** Valeurs à écrire (après `erreursParcelle` vide) ; textes nettoyés, facultatifs vides = null. */
export function parcelleAEcrire(s: SaisieParcelle): {
  section: string;
  lieuDit: string;
  commune: string;
  surfacePacHa: number;
  surfaceCadastreHa: number | null;
  proprietaire: string | null;
  finDeBail: string | null;
} {
  return {
    section: s.section.trim().replace(/\s+/g, " "),
    lieuDit: (s.lieuDit === NOUVEAU_LIEU_DIT ? s.nouveauLieuDit : s.lieuDit).trim(),
    commune: s.commune.trim(),
    surfacePacHa: lireNombreFr(s.surfacePac) ?? 0,
    surfaceCadastreHa: lireNombreFr(s.surfaceCadastre),
    proprietaire: s.proprietaire.trim() || null,
    finDeBail: s.finDeBail.trim() || null,
  };
}

/** Surface tapée à la française, sans zéro inutile (« 18,552 », « 0,9261 »). */
const versSaisie = (x: number | undefined) =>
  x === undefined ? "" : x.toLocaleString("fr-FR", { maximumFractionDigits: 4, useGrouping: false });

/** Valeurs de départ de « Modifier la parcelle ». */
export function parcellePourFormulaire(p: ParcelleCalc): SaisieParcelle {
  return {
    lieuDit: p.lieuDit?.trim() ?? "",
    nouveauLieuDit: "",
    section: p.section?.trim() ?? "",
    commune: p.commune?.trim() ?? "",
    surfacePac: versSaisie(p.surfacePacHa),
    surfaceCadastre: versSaisie(p.surfaceCadastreHa),
    proprietaire: p.proprietaire ?? "",
    finDeBail: p.finDeBail ?? "",
  };
}

// ---------- Formulaire Champ ----------

export type ContexteChamp = {
  parcelles: readonly ParcelleCalc[];
  /** Tous les champs (toutes campagnes). */
  champs: readonly ChampCalc[];
  /** Campagne dont on regarde le partage des parcelles (campagne affichée). */
  campagneId: string | null;
  /** Champ modifié (Modifier le champ) : il ne compte pas comme « autre champ ». */
  champId?: string;
};

/** Autres champs de la campagne qui contiennent la parcelle (noms). */
function autresChamps(ctx: ContexteChamp, parcelleId: string): string[] {
  return ctx.champs
    .filter((c) => c.campagne === ctx.campagneId && c.id !== ctx.champId && (c.parcelles ?? []).includes(parcelleId))
    .map((c) => c.nom?.trim() || "à vérifier")
    .sort(parTexte);
}

export type PartParcelle = {
  id: string;
  section: string;
  lieuDit: string;
  /** Surface PAC ÷ (nombre d'autres champs de la campagne + 1) ; null si la surface est à vérifier. */
  partHa: number | null;
  partagee: boolean;
  /** « ZC 22 · En Combe Martin · 18,552 ha (partagée) ». */
  libelle: string;
};

function part(ctx: ContexteChamp, id: string): PartParcelle {
  const p = ctx.parcelles.find((x) => x.id === id);
  const autres = autresChamps(ctx, id);
  const pac = p ? surfaceObligatoire(p, "surfacePacHa").valeur : null;
  const partHa = pac === null ? null : pac / (autres.length + 1);
  const section = p?.section?.trim() || "à vérifier";
  const lieuDit = p?.lieuDit?.trim() || "à vérifier";
  return {
    id,
    section,
    lieuDit,
    partHa,
    partagee: autres.length > 0,
    libelle: `${section} · ${lieuDit} · ${partHa === null ? "à vérifier" : texteHaParcelle(partHa)} ha${autres.length ? " (partagée)" : ""}`,
  };
}

/** Parcelles choisies (étiquettes avec ✕), dans l'ordre de choix. */
export const parcellesChoisies = (ctx: ContexteChamp, choisies: readonly string[]): PartParcelle[] =>
  choisies.map((id) => part(ctx, id));

/**
 * Surface PAC proposée en gris = Σ parts des parcelles choisies (une parcelle partagée avec n autres champs de la
 * campagne compte pour 1 / (n + 1)), à 4 décimales (précision du champ Airtable). null sans parcelle lisible.
 */
export function surfaceProposee(ctx: ContexteChamp, choisies: readonly string[]): number | null {
  const parts = parcellesChoisies(ctx, choisies)
    .map((p) => p.partHa)
    .filter((x): x is number => x !== null);
  if (!parts.length) return null;
  return Math.round(parts.reduce((a, x) => a + x, 0) * 10000) / 10000;
}

export type OptionParcelle = {
  id: string;
  section: string;
  lieuDit: string;
  /** Surface PAC entière de la parcelle (« 18,552 »). */
  surfacePac: string;
  /** « (déjà dans : Combe Martin) » ou "". */
  deja: string;
};

/** Liste « + Ajouter une parcelle » : parcelles pas encore choisies, recherche sur section ou lieu-dit (sans accents). */
export function optionsParcelles(ctx: ContexteChamp, choisies: readonly string[], recherche = ""): OptionParcelle[] {
  const q = normaliser(recherche.trim());
  return ctx.parcelles
    .filter((p) => !choisies.includes(p.id))
    .filter((p) => !q || normaliser(p.section ?? "").includes(q) || normaliser(p.lieuDit ?? "").includes(q))
    .map((p) => {
      const autres = autresChamps(ctx, p.id);
      const pac = surfaceObligatoire(p, "surfacePacHa").valeur;
      return {
        id: p.id,
        section: p.section?.trim() || "à vérifier",
        lieuDit: p.lieuDit?.trim() || "à vérifier",
        surfacePac: pac === null ? "à vérifier" : texteHaParcelle(pac),
        deja: autres.length ? `(déjà dans : ${autres.join(", ")})` : "",
      };
    })
    .sort((a, b) => parTexte(a.lieuDit, b.lieuDit) || parTexte(a.section, b.section));
}

export type SaisieChamp = {
  nom: string;
  /** IDs Parcellaire. */
  parcelles: readonly string[];
  /** IDs des campagnes cochées (maquette : la campagne affichée cochée par défaut). */
  campagnes: readonly string[];
  /** Surface tapée ; "" = valeur proposée. */
  surfacePac: string;
};

export type CaseChamp = "nom" | "parcelles" | "campagnes" | "surfacePac";

/** Surface retenue : tapée, sinon proposée (c'est ce qui est enregistré). */
export function surfaceRetenue(s: Pick<SaisieChamp, "surfacePac">, proposee: number | null): number | null {
  return s.surfacePac.trim() ? lireNombreFr(s.surfacePac) : proposee;
}

/**
 * Erreurs au clic sur Enregistrer (maquettes Nouveau / Modifier champ) : nom, campagne (celle affichée, decisions.md
 * 14/12), surface retenue ≠ 0 (sans parcelle, la surface est à taper) (une surface tapée illisible ou négative est aussi refusée). En plus de la
 * maquette : nom déjà pris par un autre champ d'une campagne cochée (« unique dans la campagne », schema.md).
 */
export function erreursChamp(
  s: SaisieChamp,
  ctx: Pick<ContexteChamp, "champs" | "champId"> & { campagnes?: readonly CampagneAdminCalc[] },
  proposee: number | null,
): Partial<Record<CaseChamp, string>> {
  const e: Partial<Record<CaseChamp, string>> = {};
  const nom = normaliser(s.nom.trim());
  if (!nom) e.nom = "Indiquez le nom du champ.";
  else {
    const pris = s.campagnes.filter((k) =>
      ctx.champs.some((c) => c.id !== ctx.champId && c.campagne === k && normaliser(c.nom?.trim() ?? "") === nom),
    );
    if (pris.length) {
      const noms = pris.map((k) => ctx.campagnes?.find((c) => c.id === k)?.nom ?? "cette campagne");
      e.nom = `Un champ porte déjà ce nom en ${noms.join(", ")}.`;
    }
  }
  // Parcelles facultatives (« Autre (soja 2026) » n'en a pas ; Nardis, 14/12). Une seule campagne : celle affichée.
  if (!s.campagnes.length) e.campagnes = "Choisissez au moins une campagne.";
  const tapee = surfaceTapee(s.surfacePac);
  const v = surfaceRetenue(s, proposee);
  if (tapee.erreur || v === null || !(v > 0)) e.surfacePac = messagePoint(s.surfacePac) ?? "La surface ne peut pas être à 0.";
  return e;
}

/** Valeurs de départ de « Modifier le champ » : la ligne de SA campagne seulement. */
export function champPourFormulaire(c: ChampCalc): SaisieChamp {
  return {
    nom: c.nom?.trim() ?? "",
    parcelles: [...(c.parcelles ?? [])],
    campagnes: c.campagne ? [c.campagne] : [],
    surfacePac: c.surfacePacHa === undefined ? "" : versSaisie(c.surfacePacHa),
  };
}
