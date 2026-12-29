/**
 * Création relancée après une réponse perdue (coupure, erreur 500 après l'écriture) : le navigateur joint les essais
 * précédents ; le serveur cherche ce qu'ils ont écrit (créé depuis le premier essai, mêmes valeurs) et le reprend.
 * Sans cela, une vente serait enregistrée deux fois. Pur.
 */
import { z } from "zod";

export type Essais<S> = {
  /** Temps écoulé depuis le premier essai, mesuré par le navigateur (son heure peut être fausse, pas la durée). */
  ecouleMs: number;
  saisies: S[];
};

export const essaisSchema = <S extends z.ZodType>(saisie: S) =>
  z.strictObject({ ecouleMs: z.number().min(0).max(7 * 86_400_000), saisies: z.array(saisie).min(1).max(5) }).optional();

/** Marge pour l'écart d'horloge entre le serveur et Airtable. */
const MARGE_MS = 10_000;

/** L'enregistrement a-t-il été créé depuis le premier essai ? */
export function creeDepuisEssais(e: { ecouleMs: number }, maintenant = Date.now()): (r: { creeLe?: string }) => boolean {
  const debut = maintenant - e.ecouleMs - MARGE_MS;
  return (r) => !!r.creeLe && Date.parse(r.creeLe) >= debut;
}

/** Valeurs à écrire des essais précédents, pour reconnaître ce qu'ils ont laissé (un essai invalide n'a rien écrit). */
export function valeursDesEssais<S, V>(essais: Essais<S> | undefined, valider: (saisie: S) => { ok: true; valeurs: V } | { ok: false }): V[] {
  return (essais?.saisies ?? []).flatMap((s) => {
    const r = valider(s);
    return r.ok ? [r.valeurs] : [];
  });
}
