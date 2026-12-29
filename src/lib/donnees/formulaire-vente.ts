import "server-only";
/**
 * Formulaires Vente et Aide PAC : lectures pour les afficher et écritures dans Airtable.
 * Contrôles de saisie : src/lib/formulaires/vente.ts (pur).
 */
import { formuleEgal, formulePrefixe, lire, lireParIds } from "@/lib/airtable/acces";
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
import { estIdAirtable } from "@/lib/airtable/id";
import type { Campagne, LigneSynthese, Vente } from "@/lib/airtable/schemas";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import { ventes as defVentes } from "@/lib/airtable/schemas/ventes";
import { prochainNumeroAidePac } from "@/lib/calculs/ventes";
import { planAidePac, venteEcrite, type AidePacEcrite, type PlanAidePac, type VenteEcrite } from "@/lib/formulaires/vente";
import { creeDepuisEssais } from "@/lib/formulaires/essais";
import { champsChanges } from "./changements";
import { assurerUnique } from "./numero-unique";

const F = TABLES.ventes.fields;

/** Lignes Synthèse et ventes de la campagne. */
export async function chargerContexteVente(campagne: Campagne): Promise<{ synthese: LigneSynthese[]; ventes: Vente[] }> {
  const synthese = await lireParIds(defSynthese, campagne.synthese);
  const ventes = await lireParIds(defVentes, synthese.flatMap((s) => s.ventes));
  return { synthese, ventes };
}

/** Une vente et sa campagne (par sa ligne Synthèse) ; undefined si elle n'existe plus. */
export async function lireVente(id: string): Promise<(Vente & { campagneId?: string }) | undefined> {
  if (!estIdAirtable(id)) return undefined;
  const [v] = await lireParIds(defVentes, [id]);
  if (!v) return undefined;
  const [s] = v.synthese ? await lireParIds(defSynthese, [v.synthese]) : [];
  return { ...v, campagneId: s?.campagne };
}

function versChamps(v: VenteEcrite): ChampsEcrits {
  return {
    [F.synthese.id]: [v.syntheseId],
    [F.type.id]: v.type,
    [F.date.id]: v.date,
    [F.quantiteNetteT.id]: v.quantiteNetteT,
    [F.montantBrutEur.id]: v.montantBrutEur,
    [F.taxesEur.id]: v.taxesEur,
    [F.cotisationsEur.id]: v.cotisationsEur,
  };
}

/** Champs qui changent vraiment (une valeur « à vérifier » lue est réécrite). */
export function champsModifiesVente(a: Vente, v: VenteEcrite): ChampsEcrits {
  const actuel: ChampsEcrits = {
    [F.synthese.id]: a.synthese ? [a.synthese] : [],
    [F.type.id]: a.type ?? null,
    [F.date.id]: a.date ?? null,
    [F.quantiteNetteT.id]: a.quantiteNetteT ?? null,
    [F.montantBrutEur.id]: a.montantBrutEur ?? null,
    [F.taxesEur.id]: a.taxesEur ?? null,
    [F.cotisationsEur.id]: a.cotisationsEur ?? null,
  };
  return champsChanges(F, a, actuel, versChamps(v));
}

/** Vente écrite par un essai précédent (réponse perdue) : créée depuis, et identique à l'un d'eux. */
export function retrouverVente(ventes: readonly Vente[], ecouleMs: number, essais: readonly VenteEcrite[]): Vente | undefined {
  const recente = creeDepuisEssais({ ecouleMs });
  return ventes.find((v) => recente(v) && !v.numeroAidePac && essais.some((e) => Object.keys(champsModifiesVente(v, e)).length === 0));
}

export async function creerVente(v: VenteEcrite): Promise<string> {
  return creerBrut("ventes", versChamps(venteEcrite.parse(v)));
}

export async function modifierVente(a: Vente, v: VenteEcrite): Promise<string[]> {
  const changes = champsModifiesVente(a, venteEcrite.parse(v));
  await modifierBrut("ventes", a.id, changes);
  return Object.keys(changes);
}

export async function supprimerVente(id: string): Promise<void> {
  await supprimerBrut("ventes", id);
}

// ---------- Aide PAC ----------

/** Parts (ventes) d'une aide PAC, toutes campagnes, et la campagne de la première part liée. */
export async function lireAidePac(numero: string): Promise<{ parts: Vente[]; campagneId?: string }> {
  const parts = await lire(defVentes, formuleEgal(F.numeroAidePac.id, numero));
  const syntheseId = parts.find((p) => p.synthese)?.synthese;
  const [s] = syntheseId ? await lireParIds(defSynthese, [syntheseId]) : [];
  return { parts, campagneId: s?.campagne };
}

/** N° d'une nouvelle aide de la campagne : `PAC-<année de récolte>-<n>`, n = plus grand existant (toutes ventes) + 1. */
async function numeroNouvelleAide(anneeRecolte: number): Promise<string> {
  const existantes = await lire(defVentes, formulePrefixe(F.numeroAidePac.id, `PAC-${anneeRecolte}-`));
  return prochainNumeroAidePac(anneeRecolte, existantes);
}

const champsPart = (numero: string, date: string | null, syntheseId: string, montantEur: number): ChampsEcrits => ({
  [F.synthese.id]: [syntheseId],
  [F.type.id]: "Aides PAC",
  [F.date.id]: date,
  [F.montantBrutEur.id]: montantEur,
  [F.numeroAidePac.id]: numero,
});

/** Parts écrites par les essais précédents d'une nouvelle aide : mêmes date, culture et montant, et récentes. */
export function retrouverAidePac(ventes: readonly Vente[], ecouleMs: number, essais: readonly AidePacEcrite[]): Vente[] {
  const recente = creeDepuisEssais({ ecouleMs });
  const cts = (x: number | undefined) => Math.round((x ?? 0) * 100);
  return ventes.filter(
    (v) =>
      v.type === "Aides PAC" &&
      !!v.numeroAidePac &&
      recente(v) &&
      essais.some((e) => (v.date ?? null) === e.date && e.parts.some((p) => p.syntheseId === v.synthese && cts(p.montantEur) === cts(v.montantBrutEur))),
  );
}

/**
 * Écrit l'aide : calcule le plan (src/lib/formulaires/vente.ts) sur les parts existantes (celles du N° modifié, ou celles
 * d'un essai interrompu), puis crée, met à jour, supprime. Nouvelle aide (`numero` absent) : le N° est donné ici, et
 * changé s'il est pris au même moment par un autre. Plan rejouable : relancer la même demande ne crée pas de doublon.
 */
export async function enregistrerAidePac(
  aide: { numero: string } | { anneeRecolte: number; reprise: readonly Vente[] },
  voulu: AidePacEcrite,
): Promise<PlanAidePac> {
  const nouvelle = "anneeRecolte" in aide;
  const parts = nouvelle ? aide.reprise : (await lireAidePac(aide.numero)).parts;
  const numero = nouvelle ? (parts[0]?.numeroAidePac ?? (await numeroNouvelleAide(aide.anneeRecolte))) : aide.numero;
  const plan = planAidePac(
    parts.filter((p) => p.type === "Aides PAC").map((p) => ({ id: p.id, syntheseId: p.synthese, montantEur: p.montantBrutEur, date: p.date })),
    voulu,
  );
  const creees = await creerPlusieursBrut("ventes", plan.creer.map((p) => champsPart(numero, voulu.date, p.syntheseId, p.montantEur)));
  await modifierPlusieursBrut(
    "ventes",
    plan.modifier.map((p) => ({ id: p.id, champs: { [F.montantBrutEur.id]: p.montantEur, [F.date.id]: voulu.date } })),
  );
  if (nouvelle) {
    const gardees = [...creees, ...parts.map((p) => p.id).filter((id) => !plan.supprimer.includes(id))];
    await assurerUnique({
      numero,
      miens: new Set([...gardees, ...plan.supprimer]),
      porteurs: async (n) => (await lireAidePac(n)).parts,
      suivant: () => numeroNouvelleAide(aide.anneeRecolte),
      renumeroter: (n) => modifierPlusieursBrut("ventes", gardees.map((id) => ({ id, champs: { [F.numeroAidePac.id]: n } }))),
    });
  }
  await supprimerPlusieursBrut("ventes", plan.supprimer);
  return plan;
}

/** Supprime toutes les parts de l'aide (rejouable : une part déjà supprimée n'est plus relue). */
export async function supprimerAidePac(numero: string): Promise<number> {
  const { parts } = await lireAidePac(numero);
  const ids = parts.filter((p) => p.type === "Aides PAC").map((p) => p.id);
  await supprimerPlusieursBrut("ventes", ids);
  return ids.length;
}
