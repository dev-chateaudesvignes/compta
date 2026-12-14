/**
 * Mise en forme de l'écran Admin (textes prêts pour les composants, données sérialisables, sans les `source`).
 * Pur : ni React ni Airtable. Importé aussi par le composant client (onglet et lieu-dit choisis dans le navigateur).
 */
import {
  afficherSurface,
  afficherSurfaceParcelle,
  couleurProposee,
  MESSAGES_ASSOLEMENT,
  MESURES_LIVRAISON,
  PALETTE_CULTURES,
  type Cellule,
  type ChampDeCampagne,
  type EcranAdmin,
  type OptionListe,
  type Suppression,
  type Texte,
} from "@/lib/calculs/admin";
import { slugNom } from "@/components/onglets";

/** Texte affiché ; `vide` = gris (« — ») ; `aVerifier` = rouge. */
export type AffA = { texte: string; aVerifier: boolean; vide?: boolean };

export const ONGLETS_ADMIN = [
  { cle: "parcellaire", libelle: "Parcellaire" },
  { cle: "champs", libelle: "Champs" },
  { cle: "assolement", libelle: "Assolement" },
  { cle: "cultures", libelle: "Cultures" },
] as const;
export type OngletAdmin = (typeof ONGLETS_ADMIN)[number]["cle"];
export const ONGLET_PAR_DEFAUT: OngletAdmin = "parcellaire";

/** Paramètre d'URL `onglet` → onglet ; valeur inconnue = Parcellaire (maquette). */
export const lireOnglet = (s: string | undefined): OngletAdmin =>
  ONGLETS_ADMIN.find((o) => o.cle === s)?.cle ?? ONGLET_PAR_DEFAUT;

const A_VERIFIER = "à vérifier";
const SLUG_A_VERIFIER = "a-verifier";

const texteAff = (t: Texte, vide = "—"): AffA =>
  t.aVerifier ? { texte: A_VERIFIER, aVerifier: true } : t.valeur ? { texte: t.valeur, aVerifier: false } : { texte: vide, aVerifier: false, vide: true };

const surfaceAff = (c: Cellule, parcelle = false): AffA => {
  const a = parcelle ? afficherSurfaceParcelle(c) : afficherSurface(c);
  return { texte: a.texte, aVerifier: a.etat === "a-verifier", vide: a.etat === "vide" };
};

/** Libellés accessibles des boutons ⋯ : numérotés s'ils se répètent (ils doivent rester distinguables). */
function uniques(libelles: string[]): string[] {
  const n = new Map<string, number>();
  for (const l of libelles) n.set(l, (n.get(l) ?? 0) + 1);
  const rang = new Map<string, number>();
  return libelles.map((l) => {
    if ((n.get(l) ?? 0) < 2) return l;
    const r = (rang.get(l) ?? 0) + 1;
    rang.set(l, r);
    return `${l} — ${r}`;
  });
}

export type SuppressionVue = Pick<Suppression, "possible" | "raison" | "confirmation">;
const supp = (s: Suppression): SuppressionVue => ({ possible: s.possible, raison: s.raison, confirmation: s.confirmation });

// ---------- Parcellaire ----------

export type ParcelleVue = {
  id: string;
  section: AffA;
  commune: AffA;
  pac: AffA;
  cadastre: AffA;
  proprietaire: AffA;
  bail: AffA;
  champs: string;
  libelleActions: string;
  suppression: SuppressionVue;
};
export type LieuDitVue = { slug: string; nom: AffA; parcelles: ParcelleVue[] };

// ---------- Champs ----------

export type ChampVue = {
  id: string;
  nom: AffA;
  parcelles: { texte: string; aVerifier: boolean }[];
  pac: AffA;
  campagnes: string[];
  libelleActions: string;
  suppression: SuppressionVue;
};

// ---------- Assolement ----------

export type LigneAssolementVue = {
  id: string;
  champId: string | null;
  cultureId: string | null;
  /** Surface à la française pour la case (« 21,58 ») ; "" si vide ou à vérifier. */
  surfaceSaisie: string;
  champ: AffA;
  culture: AffA;
  couleur: string;
  surface: AffA;
  erreur: boolean;
  messages: string[];
  raisonRetrait: string | null;
};

// ---------- Cultures ----------

export type CultureVue = {
  id: string;
  nom: AffA;
  couleur: string;
  affichee: boolean;
  texteLivraison: string;
  modifiable: boolean;
  /** Mesures de livraison cochées (cases du bouton Modifier). */
  mesures: string[];
};

export type VueAdmin = {
  parcellaire: { sousTitre: string; lieuxDits: LieuDitVue[]; lieuDitParDefaut: string };
  champs: { lignes: ChampVue[]; total: AffA };
  assolement: {
    titre: string;
    lignes: LigneAssolementVue[];
    total: AffA;
    optionsChamp: OptionListe[];
    optionsCulture: OptionListe[];
    champsDeLaCampagne: ChampDeCampagne[];
    controle: { ok: boolean; libelle: string; totalAssolement: string; totalChamps: string; message: string; champsAVerifier: string[] };
  };
  cultures: {
    sousTitre: string;
    lignes: CultureVue[];
    mesures: string[];
    palette: string[];
    couleurProposee: string;
  };
};

export function vueAdmin(e: EcranAdmin): VueAdmin {
  // Parcellaire
  const lieuxDits = e.parcellaire.lieuxDits.map((ld) => ({
    slug: ld.nom === null ? SLUG_A_VERIFIER : slugNom(ld.nom, SLUG_A_VERIFIER),
    nom: ld.nom === null ? { texte: A_VERIFIER, aVerifier: true } : { texte: ld.nom, aVerifier: false },
    parcelles: ld.parcelles,
  }));
  const toutesParcelles = lieuxDits.flatMap((ld) => ld.parcelles);
  const libP = uniques(toutesParcelles.map((p) => `Actions pour la parcelle ${p.section.valeur ?? "sans section"}`));
  const libParId = new Map(toutesParcelles.map((p, i) => [p.id, libP[i]]));
  const parcellaire = {
    sousTitre: e.parcellaire.sousTitre,
    lieuDitParDefaut: lieuxDits[0]?.slug ?? "",
    lieuxDits: lieuxDits.map((ld) => ({
      ...ld,
      parcelles: ld.parcelles.map(
        (p): ParcelleVue => ({
          id: p.id,
          section: texteAff(p.section),
          commune: texteAff(p.commune),
          pac: surfaceAff(p.surfacePacHa, true),
          cadastre: surfaceAff(p.surfaceCadastreHa, true),
          proprietaire: p.proprietaire ? { texte: p.proprietaire, aVerifier: false } : { texte: "—", aVerifier: false, vide: true },
          bail: texteAff(p.finDeBail),
          champs: p.texteChamps,
          libelleActions: libParId.get(p.id)!,
          suppression: supp(p.suppression),
        }),
      ),
    })),
  };

  // Champs
  const libC = uniques(e.champs.lignes.map((c) => `Actions pour le champ ${c.nom.valeur ?? "sans nom"}`));
  const champs = {
    lignes: e.champs.lignes.map(
      (c, i): ChampVue => ({
        id: c.id,
        nom: texteAff(c.nom),
        parcelles: c.parcelles.map((s) => ({ texte: s, aVerifier: s === A_VERIFIER })),
        pac: surfaceAff(c.surfacePacHa),
        // Plages de campagnes consécutives (« 2013 / 2014 → 2025 / 2026 ») : une pastille par plage.
        campagnes: c.texteCampagnes ? c.texteCampagnes.split(", ") : [],
        libelleActions: libC[i],
        suppression: supp(c.suppression),
      }),
    ),
    total: surfaceAff(e.champs.totalHa),
  };

  // Assolement
  const k = e.assolement.controle;
  const assolement = {
    titre: e.assolement.titre,
    lignes: e.assolement.lignes.map(
      (a): LigneAssolementVue => ({
        id: a.id,
        champId: a.champId,
        cultureId: a.cultureId,
        surfaceSaisie: a.surfaceHa.valeur === null ? "" : a.surfaceHa.valeur.toLocaleString("fr-FR", { maximumFractionDigits: 4, useGrouping: false }),
        champ: texteAff(a.champ),
        culture: texteAff(a.culture),
        couleur: a.couleur,
        surface: surfaceAff(a.surfaceHa),
        erreur: a.aVerifier,
        messages: a.erreurs.map((x) => MESSAGES_ASSOLEMENT[x]),
        raisonRetrait: a.suppression.possible ? null : a.suppression.raison,
      }),
    ),
    total: surfaceAff(k.totalAssolementHa),
    // Une ligne garde sa culture même masquée (rien n'est changé en silence).
    optionsChamp: e.assolement.optionsChamp,
    optionsCulture: [
      ...e.assolement.optionsCulture,
      ...e.assolement.lignes
        .filter((a) => a.cultureId && !e.assolement.optionsCulture.some((o) => o.valeur === a.cultureId))
        .map((a) => ({ valeur: a.cultureId!, libelle: a.culture.valeur ?? A_VERIFIER, couleur: a.couleur })),
    ].filter((o, i, t) => t.findIndex((x) => x.valeur === o.valeur) === i),
    champsDeLaCampagne: e.assolement.champsDeLaCampagne,
    controle: {
      ok: k.ok,
      libelle: k.libelle,
      totalAssolement: afficherSurface(k.totalAssolementHa).texte,
      totalChamps: afficherSurface(k.totalChampsHa).texte,
      message: k.message,
      champsAVerifier: k.champsAVerifier,
    },
  };

  // Cultures
  const cultures = {
    sousTitre: e.cultures.sousTitre,
    lignes: e.cultures.lignes.map(
      (c): CultureVue => ({
        id: c.id,
        nom: texteAff(c.nom),
        couleur: c.couleur,
        affichee: c.affichee,
        texteLivraison: c.texteLivraison,
        modifiable: c.modifiable,
        mesures: c.mesures,
      }),
    ),
    mesures: [...MESURES_LIVRAISON],
    palette: [...PALETTE_CULTURES],
    couleurProposee: couleurProposee(e.cultures.lignes.map((c) => c.source)),
  };

  return { parcellaire, champs, assolement, cultures };
}

/** Paramètre d'URL `lieu` → slug d'un lieu-dit existant ; sinon le premier (maquette). */
export const lireLieuDit = (v: VueAdmin, slug: string | undefined): string =>
  v.parcellaire.lieuxDits.find((l) => l.slug === slug)?.slug ?? v.parcellaire.lieuDitParDefaut;
