/**
 * Écritures de l'écran Admin : contrôles et plans (TypeScript pur, partagé par le navigateur et le serveur).
 * Règles d'affichage et contrôles de saisie : src/lib/calculs/admin.ts. Décisions : 27/11 « Admin », 10/12 « Écran
 * Admin », 14/12 « Admin : campagne d'un champ, champs facultatifs, campagnes terminées » et « Formulaires Admin ».
 */
import { z } from "zod";
import { idAirtable } from "@/lib/airtable/id";
import {
  controleSurfaces,
  erreursCulture,
  MESSAGES_ASSOLEMENT,
  MESSAGES_CULTURE,
  MESURES_LIVRAISON,
  type AssolementAdminCalc,
  type ChampDeCampagne,
  type CultureAdminCalc,
} from "@/lib/calculs/admin";
import { lireNombreFr, messagePoint } from "@/lib/calculs/livraisons";

// ---------- Parcelle et champ (saisies envoyées par le navigateur) ----------

export const saisieParcelleSchema = z.strictObject({
  lieuDit: z.string().max(100),
  nouveauLieuDit: z.string().max(100),
  section: z.string().max(40),
  commune: z.string().max(100),
  surfacePac: z.string().max(30),
  surfaceCadastre: z.string().max(30),
  proprietaire: z.string().max(200),
  finDeBail: z.string().max(20),
});

export const saisieChampSchema = z.strictObject({
  nom: z.string().max(100),
  parcelles: z.array(idAirtable).max(60),
  surfacePac: z.string().max(30),
});

/**
 * Lieu-dit et commune sont des listes Airtable (sélection unique) : l'app n'écrit que des options existantes (pas
 * de « + Nouveau lieu-dit » tant que ces champs ne sont pas du texte ; proposition à Nardis du 14/12).
 */
export function erreursOptionsParcelle(
  s: { lieuDit: string; commune: string },
  options: { lieuxDits: readonly string[]; communes: readonly string[] },
): { lieuDit?: string; commune?: string } {
  const e: { lieuDit?: string; commune?: string } = {};
  if (s.lieuDit && !options.lieuxDits.includes(s.lieuDit)) e.lieuDit = "Choisissez un lieu-dit.";
  if (s.commune.trim() && !options.communes.includes(s.commune.trim())) e.commune = "Choisissez une commune.";
  return e;
}

// ---------- Assolement ----------

export const saisieAssolementSchema = z.array(
  z.strictObject({
    /** Ligne existante, ou null pour une ligne ajoutée. */
    id: idAirtable.nullable(),
    champId: idAirtable.nullable(),
    cultureId: idAirtable.nullable(),
    surface: z.string().max(30),
  }),
).max(200);
export type SaisieAssolement = z.infer<typeof saisieAssolementSchema>;

export type LigneAssolementVoulue = { id: string | null; champId: string; cultureId: string; surfaceHa: number };

export type ResultatAssolement =
  | { ok: true; lignes: LigneAssolementVoulue[] }
  | { ok: false; erreurs: string[][]; bandeau: string };

/**
 * Contrôle avant d'enregistrer l'onglet Assolement : chaque ligne a un champ de la campagne, une culture, une
 * surface > 0, et un champ n'a pas deux fois la même culture. L'écart de total (assolement ≠ champs) n'empêche pas
 * d'enregistrer : le bouton du contrôle reste rouge. Une ligne retirée qui a des livraisons est refusée.
 */
export function validerAssolement(
  saisie: SaisieAssolement,
  ctx: {
    champs: readonly ChampDeCampagne[];
    cultures: ReadonlySet<string>;
    existantes: readonly AssolementAdminCalc[];
    /** Lignes affichées à l'ouverture de l'écran : seules celles-là peuvent avoir été retirées. */
    affichees: readonly string[];
  },
): ResultatAssolement {
  const lignes = saisie.map((l) => ({ champId: l.champId, cultureId: l.cultureId, surfaceHa: lireNombreFr(l.surface) }));
  const k = controleSurfaces(ctx.champs, lignes, ctx.cultures);
  const parId = new Map(ctx.existantes.map((a) => [a.id, a]));
  const erreurs = k.erreursLignes.map((e, i) => {
    const l = saisie[i];
    const point = messagePoint(l.surface);
    const messages = e.map((x) => (x === "surface" && point ? point : MESSAGES_ASSOLEMENT[x]));
    // Même règle que « Retirer » : les livraisons resteraient sur l'ancienne culture.
    const a = l.id ? parId.get(l.id) : undefined;
    const change = a && ((a.champ && a.champ !== l.champId) || (a.culture && a.culture !== l.cultureId));
    if (change && a.livraisons?.length) messages.push(MESSAGE_LIGNE_LIVREE);
    return messages;
  });
  const gardees = new Set(saisie.map((l) => l.id).filter(Boolean));
  const affichees = new Set(ctx.affichees);
  const retireesAvecLivraisons = ctx.existantes.filter((a) => affichees.has(a.id) && !gardees.has(a.id) && (a.livraisons?.length ?? 0) > 0);
  const n = erreurs.filter((e) => e.length).length + retireesAvecLivraisons.length;
  if (n) {
    const bandeau = retireesAvecLivraisons.length
      ? "Une ligne retirée a des livraisons : elle ne peut pas être retirée."
      : `${n} ${n > 1 ? "lignes sont" : "ligne est"} à corriger.`;
    return { ok: false, erreurs, bandeau };
  }
  return {
    ok: true,
    lignes: saisie.map((l, i) => ({ id: l.id, champId: l.champId!, cultureId: l.cultureId!, surfaceHa: lignes[i].surfaceHa! })),
  };
}

export const MESSAGE_LIGNE_LIVREE = "Des livraisons sont rattachées à cette ligne : son champ et sa culture ne se changent pas.";

export type PlanAssolement = {
  creer: LigneAssolementVoulue[];
  modifier: { id: string; ligne: LigneAssolementVoulue }[];
  supprimer: string[];
};

const mil4 = (x: number | undefined) => Math.round((x ?? 0) * 10000);

/**
 * Plan d'écriture de l'assolement. Une ligne ajoutée reprend une ligne existante non utilisée de même champ et même
 * culture (essai précédent interrompu : pas de doublon). Seules les lignes qui changent sont écrites. Une ligne absente
 * n'est supprimée que si elle était affichée : une ligne ajoutée entre-temps dans un autre onglet est gardée.
 */
export function planAssolement(existantes: readonly AssolementAdminCalc[], voulues: readonly LigneAssolementVoulue[], affichees: readonly string[]): PlanAssolement {
  const plan: PlanAssolement = { creer: [], modifier: [], supprimer: [] };
  const parId = new Map(existantes.map((a) => [a.id, a]));
  const prises = new Set(voulues.map((v) => v.id).filter((x): x is string => !!x && parId.has(x)));
  for (const v of voulues) {
    let a = v.id ? parId.get(v.id) : undefined;
    if (!a) {
      a = existantes.find((x) => !prises.has(x.id) && x.champ === v.champId && x.culture === v.cultureId);
      if (a) prises.add(a.id);
    }
    if (!a) plan.creer.push(v);
    else if (a.champ !== v.champId || a.culture !== v.cultureId || mil4(a.surfaceHa) !== mil4(v.surfaceHa) || a.aVerifier.length)
      plan.modifier.push({ id: a.id, ligne: { ...v, id: a.id } });
  }
  plan.supprimer = existantes.filter((a) => !prises.has(a.id) && affichees.includes(a.id)).map((a) => a.id);
  return plan;
}

// ---------- Cultures ----------

export const saisieCultureSchema = z.strictObject({
  nom: z.string().max(60),
  couleur: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  mesures: z.array(z.enum(MESURES_LIVRAISON as [string, ...string[]])).max(20),
});
export type SaisieCulture = z.infer<typeof saisieCultureSchema>;

/** Nom obligatoire et nouveau ; message de la case Nom, null sans erreur. */
export function erreurNouvelleCulture(s: { nom: string }, cultures: readonly Pick<CultureAdminCalc, "nom">[]): string | null {
  const e = erreursCulture(s, cultures);
  return e.length ? MESSAGES_CULTURE[e[0]] : null;
}

/** Mesures cochées dans l'ordre de la liste (options de `Cultures.Mesures de livraison`). */
export const mesuresDansLOrdre = (m: readonly string[]) => MESURES_LIVRAISON.filter((x) => m.includes(x));
