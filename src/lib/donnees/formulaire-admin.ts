import "server-only";
/**
 * Écritures de l'écran Admin dans Airtable : parcelles, champs (une ligne par campagne), lignes d'assolement (avec la
 * ligne Synthèse de la culture), cultures. Chaque fonction relit la base avant d'écrire ; contrôles purs :
 * src/lib/calculs/admin.ts et src/lib/formulaires/admin.ts.
 */
import { lire, lireParIds } from "@/lib/airtable/acces";
import {
  creerBrut,
  creerPlusieursBrut,
  modifierBrut,
  modifierPlusieursBrut,
  supprimerBrut,
  supprimerPlusieursBrut,
  type ChampsEcrits,
} from "@/lib/airtable/client";
import { TABLES } from "@/lib/airtable/fields";
import type { Campagne } from "@/lib/airtable/schemas";
import { assolement as defAssolement } from "@/lib/airtable/schemas/assolement";
import { champs as defChamps } from "@/lib/airtable/schemas/champs";
import { cultures as defCultures } from "@/lib/airtable/schemas/cultures";
import { parcellaire as defParcellaire } from "@/lib/airtable/schemas/parcellaire";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import { cleAssolement, ordreNouvelleCulture, parcelleAEcrire } from "@/lib/calculs/admin";
import { planAssolement, type LigneAssolementVoulue, type SaisieCulture } from "@/lib/formulaires/admin";

const FP = TABLES.parcellaire.fields;
const FC = TABLES.champs.fields;
const FA = TABLES.assolement.fields;
const FK = TABLES.cultures.fields;
const FS = TABLES.synthese.fields;

/** Options des listes Lieu-dit et Commune (sélections Airtable, schéma généré). */
export const OPTIONS_PARCELLE = { lieuxDits: [...FP.lieuDit.choices], communes: [...FP.commune.choices] };

export const lireParcelles = () => lire(defParcellaire);
export const lireChamps = () => lire(defChamps);
export const lireCultures = () => lire(defCultures);

const egal = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Seuls les champs qui changent (un champ « à vérifier » est toujours réécrit). */
function changes(avant: ChampsEcrits, apres: ChampsEcrits, aVerifier: readonly string[] = []): ChampsEcrits {
  const forces = new Set(aVerifier);
  return Object.fromEntries(Object.entries(apres).filter(([k, v]) => forces.has(k) || !egal(avant[k], v)));
}

// ---------- Parcelle ----------

type ParcelleEcrite = ReturnType<typeof parcelleAEcrire>;
const champsParcelle = (v: ParcelleEcrite): ChampsEcrits => ({
  [FP.section.id]: v.section,
  [FP.lieuDit.id]: v.lieuDit,
  [FP.commune.id]: v.commune,
  [FP.surfacePacHa.id]: v.surfacePacHa,
  [FP.surfaceCadastreHa.id]: v.surfaceCadastreHa,
  [FP.proprietaire.id]: v.proprietaire,
  [FP.finDeBail.id]: v.finDeBail,
});

export const creerParcelle = (v: ParcelleEcrite) => creerBrut("parcellaire", champsParcelle(v));

export async function modifierParcelle(idParcelle: string, v: ParcelleEcrite): Promise<void> {
  const [p] = await lireParIds(defParcellaire, [idParcelle]);
  if (!p) throw new Disparu();
  const avant = champsParcelle({
    section: p.section ?? "",
    lieuDit: p.lieuDit ?? "",
    commune: p.commune ?? "",
    surfacePacHa: p.surfacePacHa ?? 0,
    surfaceCadastreHa: p.surfaceCadastreHa ?? null,
    proprietaire: p.proprietaire ?? null,
    finDeBail: p.finDeBail ?? null,
  });
  const c = changes(avant, champsParcelle(v), p.aVerifier.map((x) => FP[x.cle as keyof typeof FP]?.id));
  if (Object.keys(c).length) await modifierBrut("parcellaire", idParcelle, c);
}

export const supprimerParcelle = (idParcelle: string) => supprimerBrut("parcellaire", idParcelle);

/** Enregistrement absent (supprimé ailleurs). */
export class Disparu extends Error {}

// ---------- Champ ----------

export type ChampEcrit = { nom: string; parcelles: string[]; surfacePacHa: number };

export const creerChamp = (campagne: Campagne, v: ChampEcrit) =>
  creerBrut("champs", {
    [FC.nom.id]: v.nom,
    [FC.campagne.id]: [campagne.id],
    [FC.parcelles.id]: v.parcelles,
    [FC.surfacePacHa.id]: v.surfacePacHa,
  });

/**
 * Modifie le champ, puis remet à jour la Clé de ses lignes d'assolement. Chaque clé est comparée à la clé attendue, que le
 * nom vienne de changer ou non : après une panne entre les deux écritures, un nouvel enregistrement termine le travail.
 */
export async function modifierChamp(idChamp: string, v: ChampEcrit, anneeDeRecolte: number | undefined): Promise<void> {
  const [c] = await lireParIds(defChamps, [idChamp]);
  if (!c) throw new Disparu();
  const ch = changes(
    { [FC.nom.id]: c.nom ?? null, [FC.parcelles.id]: [...c.parcelles].sort(), [FC.surfacePacHa.id]: c.surfacePacHa ?? null },
    { [FC.nom.id]: v.nom, [FC.parcelles.id]: [...v.parcelles].sort(), [FC.surfacePacHa.id]: v.surfacePacHa },
    c.aVerifier.map((x) => FC[x.cle as keyof typeof FC]?.id),
  );
  if (Object.keys(ch).length) await modifierBrut("champs", idChamp, ch);
  if (anneeDeRecolte !== undefined && c.assolement.length) {
    const lignes = await lireParIds(defAssolement, c.assolement);
    const cultures = await lireParIds(defCultures, [...new Set(lignes.flatMap((a) => (a.culture ? [a.culture] : [])))]);
    const nom = new Map(cultures.map((k) => [k.id, k.nom ?? ""]));
    await modifierPlusieursBrut(
      "assolement",
      lignes
        .filter((a) => a.culture && nom.get(a.culture))
        .map((a) => ({ a, cle: cleAssolement(v.nom, anneeDeRecolte, nom.get(a.culture!)!) }))
        .filter(({ a, cle }) => a.cle !== cle)
        .map(({ a, cle }) => ({ id: a.id, champs: { [FA.cle.id]: cle } })),
    );
  }
}

export const supprimerChamp = (idChamp: string) => supprimerBrut("champs", idChamp);

// ---------- Assolement ----------

export const lireAssolement = (campagne: Campagne) => lireParIds(defAssolement, campagne.assolement);

/**
 * Enregistre l'assolement de la campagne tel que voulu : lignes créées, modifiées, retirées ; chaque ligne est liée à
 * la ligne Synthèse de sa culture dans la campagne (créée si la culture n'en a pas encore : Clé « <Culture>-<Année> »).
 * Rejouable : une ligne ajoutée lors d'un essai interrompu est reprise (même champ, même culture). `affichees` : lignes
 * que l'écran montrait. Renvoie l'ID de chaque ligne voulue, dans l'ordre.
 */
export async function enregistrerAssolement(
  campagne: Campagne,
  voulues: readonly LigneAssolementVoulue[],
  affichees: readonly string[],
): Promise<string[]> {
  const annee = campagne.anneeDeRecolte!;
  const [existantes, champs, cultures, synthese] = await Promise.all([
    lireParIds(defAssolement, campagne.assolement),
    lireParIds(defChamps, [...new Set(voulues.map((v) => v.champId))]),
    lire(defCultures),
    lireParIds(defSynthese, campagne.synthese),
  ]);
  const plan = planAssolement(existantes, voulues, affichees);
  const nomCulture = new Map(cultures.map((c) => [c.id, c.nom?.trim() ?? ""]));
  const nomChamp = new Map(champs.map((c) => [c.id, c.nom?.trim() ?? ""]));

  // Ligne Synthèse de chaque culture utilisée.
  const syntheseDe = new Map(synthese.flatMap((s) => (s.culture ? [[s.culture, s.id] as const] : [])));
  const manquantes = [...new Set([...plan.creer, ...plan.modifier.map((m) => m.ligne)].map((l) => l.cultureId))].filter(
    (c) => !syntheseDe.has(c),
  );
  const creees = await creerPlusieursBrut(
    "synthese",
    manquantes.map((c) => ({ [FS.cle.id]: `${nomCulture.get(c)}-${annee}`, [FS.campagne.id]: [campagne.id], [FS.culture.id]: [c] })),
  );
  manquantes.forEach((c, i) => syntheseDe.set(c, creees[i]));

  const champsLigne = (l: LigneAssolementVoulue): ChampsEcrits => ({
    [FA.cle.id]: cleAssolement(nomChamp.get(l.champId) ?? "", annee, nomCulture.get(l.cultureId) ?? ""),
    [FA.campagne.id]: [campagne.id],
    [FA.champ.id]: [l.champId],
    [FA.culture.id]: [l.cultureId],
    [FA.surfaceHa.id]: l.surfaceHa,
    [FA.synthese.id]: [syntheseDe.get(l.cultureId)!],
  });
  const ajoutees = await creerPlusieursBrut("assolement", plan.creer.map(champsLigne));
  await modifierPlusieursBrut("assolement", plan.modifier.map((m) => ({ id: m.id, champs: champsLigne(m.ligne) })));
  await supprimerPlusieursBrut("assolement", plan.supprimer);
  const idDe = new Map([...existantes.map((a) => [`${a.champ}|${a.culture}`, a.id] as const), ...plan.creer.map((l, i) => [`${l.champId}|${l.cultureId}`, ajoutees[i]] as const)]);
  const connues = new Set(existantes.map((a) => a.id));
  return voulues.map((v) => (v.id && connues.has(v.id) ? v.id : idDe.get(`${v.champId}|${v.cultureId}`)!));
}

// ---------- Cultures ----------

export async function creerCulture(s: SaisieCulture): Promise<string> {
  const cultures = await lire(defCultures);
  return creerBrut("cultures", {
    [FK.nom.id]: s.nom.trim(),
    [FK.couleur.id]: s.couleur.toUpperCase(),
    [FK.ordre.id]: ordreNouvelleCulture(cultures),
    [FK.affichee.id]: true,
    [FK.seLivre.id]: true,
    [FK.mesuresDeLivraison.id]: s.mesures,
  });
}

export const modifierCulture = (idCulture: string, c: { affichee?: boolean; mesures?: string[] }) =>
  modifierBrut("cultures", idCulture, {
    ...(c.affichee !== undefined && { [FK.affichee.id]: c.affichee }),
    ...(c.mesures !== undefined && { [FK.mesuresDeLivraison.id]: c.mesures }),
  });
