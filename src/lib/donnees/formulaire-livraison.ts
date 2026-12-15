import "server-only";
/**
 * Formulaire Nouvelle / Modifier livraison : ce qu'il faut lire pour l'afficher, et l'écriture dans Airtable.
 * Contrôles de saisie : src/lib/formulaires/livraison.ts (pur). Ici : ce qui demande la base
 * (cultures de la campagne, n° BL déjà utilisé, champs réellement modifiés).
 */
import { lire, lireParIds } from "@/lib/airtable/acces";
import { creerBrut, listerBrut, modifierBrut, supprimerBrut, type ChampsEcrits } from "@/lib/airtable/client";
import { TABLES } from "@/lib/airtable/fields";
import type { Lu } from "@/lib/airtable/lecture";
import type { Campagne } from "@/lib/airtable/schemas";
import { assolement as defAssolement } from "@/lib/airtable/schemas/assolement";
import { champs as defChamps } from "@/lib/airtable/schemas/champs";
import { cultures as defCultures } from "@/lib/airtable/schemas/cultures";
import { livraisons as defLivraisons } from "@/lib/airtable/schemas/livraisons";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import { optionsChamp, parOrdre } from "@/lib/calculs/livraisons";
import { livraisonEcrite, memeBon, type ChoixCulture, type LivraisonEcrite } from "@/lib/formulaires/livraison";

import { creeDepuisEssais } from "@/lib/formulaires/essais";

const F = TABLES.livraisons.fields;

/** Une culture proposée dans le formulaire (boutons de culture + liste « Champ »). */
export type ChoixCultureVue = ChoixCulture & {
  nom: string;
  couleur: string;
  options: { valeur: string; libelle: string }[];
};

/**
 * Cultures proposées : celles qui ont une ligne Synthèse dans la campagne et « Se livre » cochée,
 * plus `cultureEnPlus` (culture actuelle d'une livraison modifiée, même décochée depuis). Ordre `Cultures.Ordre`.
 */
export async function chargerChoixLivraison(campagne: Campagne, cultureEnPlus?: string): Promise<ChoixCultureVue[]> {
  const [cultures, lignesSynthese, lignesAssolement] = await Promise.all([
    lire(defCultures),
    lireParIds(defSynthese, campagne.synthese),
    lireParIds(defAssolement, campagne.assolement),
  ]);
  const champs = await lireParIds(defChamps, lignesAssolement.flatMap((a) => (a.champ ? [a.champ] : [])));
  const nomDuChamp = new Map(champs.map((c) => [c.id, c.nom]));

  return cultures
    .filter((c) => c.nom && (c.seLivre || c.id === cultureEnPlus))
    .sort(parOrdre)
    .flatMap((c): ChoixCultureVue[] => {
      // Deux lignes Synthèse pour la même culture : base modifiée à la main, on prend la première.
      const s = lignesSynthese.find((l) => l.culture === c.id);
      if (!s) return [];
      const assol = lignesAssolement
        .filter((a) => a.culture === c.id)
        .map((a) => ({ ...a, nomChamp: a.champ ? nomDuChamp.get(a.champ) : undefined }));
      return [
        {
          cultureId: c.id,
          syntheseId: s.id,
          mesuresDeLivraison: c.mesuresDeLivraison,
          assolementIds: assol.map((a) => a.id),
          nom: c.nom!,
          couleur: c.couleur ?? "#6A766E",
          options: optionsChamp(assol),
        },
      ];
    });
}

export type LivraisonExistante = Lu<typeof defLivraisons.schema.shape> & {
  cultureId?: string;
  campagneId?: string;
};

/** Une livraison et sa culture / campagne (par sa ligne Synthèse) ; undefined si elle n'existe plus. */
export async function lireLivraison(id: string): Promise<LivraisonExistante | undefined> {
  if (!/^rec[A-Za-z0-9]{14}$/.test(id)) return undefined;
  const [l] = await lireParIds(defLivraisons, [id]);
  if (!l) return undefined;
  const [s] = l.synthese ? await lireParIds(defSynthese, [l.synthese]) : [];
  return { ...l, cultureId: s?.culture, campagneId: s?.campagne };
}

/** Champs Airtable (par ID) d'une livraison validée. */
function versChamps(v: LivraisonEcrite): ChampsEcrits {
  const champs: ChampsEcrits = {
    [F.synthese.id]: [v.syntheseId],
    [F.assolement.id]: v.assolementId ? [v.assolementId] : [],
  };
  for (const [k, valeur] of Object.entries(v)) {
    if (k === "syntheseId" || k === "assolementId" || valeur === undefined) continue;
    champs[F[k as keyof typeof F].id] = valeur;
  }
  return champs;
}

/** Valeur lue dans Airtable, dans la forme écrite (pour comparer). */
function valeurActuelle(l: LivraisonExistante, idChamp: string): unknown {
  if (idChamp === F.synthese.id) return l.synthese ? [l.synthese] : [];
  if (idChamp === F.assolement.id) return l.assolement ? [l.assolement] : [];
  const cle = (Object.keys(F) as (keyof typeof F)[]).find((k) => F[k].id === idChamp);
  const v = cle ? (l as Record<string, unknown>)[cle] : undefined;
  return v === undefined || v === "" ? null : v;
}

/** Champs qui changent vraiment (une valeur « à vérifier » lue est réécrite si une valeur est donnée). */
export function champsModifies(actuelle: LivraisonExistante, v: LivraisonEcrite): ChampsEcrits {
  const nouveaux = versChamps(v);
  const aVerifier = new Set<string>(actuelle.aVerifier.map((a) => F[a.cle as keyof typeof F]?.id));
  return Object.fromEntries(
    Object.entries(nouveaux).filter(
      ([id, valeur]) => aVerifier.has(id) || JSON.stringify(valeurActuelle(actuelle, id)) !== JSON.stringify(valeur),
    ),
  );
}

/**
 * Livraisons qui portent l'un de ces n° de bon, majuscules et minuscules confondues (le n° BL est unique, toutes
 * campagnes). Comparés ici et non par une formule Airtable : un guillemet ou un antislash dans le n° la casserait.
 */
export async function livraisonsAvecLesBons(numeros: readonly string[]): Promise<LivraisonExistante[]> {
  const bruts = await listerBrut("livraisons", { champs: [F.numeroBl.id] });
  const ids = bruts.filter((b) => numeros.some((n) => memeBon(n, String(b.fields[F.numeroBl.id] ?? "")))).map((b) => b.id);
  return lireParIds(defLivraisons, ids);
}

/** Livraison écrite par un essai précédent (réponse perdue) : créée depuis, et identique à l'un d'eux. */
export function retrouverLivraison(trouvees: readonly LivraisonExistante[], ecouleMs: number, essais: readonly LivraisonEcrite[]) {
  const recente = creeDepuisEssais({ ecouleMs });
  return trouvees.find((l) => recente(l) && essais.some((e) => Object.keys(champsModifies(l, e)).length === 0));
}

/** Crée la livraison ; renvoie son ID. */
export async function creerLivraison(v: LivraisonEcrite): Promise<string> {
  return creerBrut("livraisons", versChamps(livraisonEcrite.parse(v)));
}

/** Met à jour les seuls champs modifiés ; renvoie leurs IDs. */
export async function modifierLivraison(actuelle: LivraisonExistante, v: LivraisonEcrite): Promise<string[]> {
  const changes = champsModifies(actuelle, livraisonEcrite.parse(v));
  await modifierBrut("livraisons", actuelle.id, changes);
  return Object.keys(changes);
}

export async function supprimerLivraison(id: string): Promise<void> {
  await supprimerBrut("livraisons", id);
}
