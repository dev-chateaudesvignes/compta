"use server";
/**
 * Enregistrer / supprimer une livraison. Chaque action vérifie la session, relit la base
 * (cultures de la campagne, n° BL déjà pris), puis écrit en UNE requête (création, mise à jour ou suppression) :
 * une erreur ne laisse jamais la base à moitié écrite. Si la réponse se perd (`incertain`), l'envoi suivant reprend la
 * livraison déjà écrite.
 */
import { z } from "zod";
import { exigerSession } from "@/lib/auth/session";
import { campagneDuSlug, chargerCampagnes } from "@/lib/donnees/campagnes";
import { dateLongue } from "@/lib/donnees/dates";
import {
  chargerChoixLivraison,
  creerLivraison,
  lireLivraison,
  livraisonsAvecLesBons,
  modifierLivraison,
  retrouverLivraison,
  supprimerLivraison,
} from "@/lib/donnees/formulaire-livraison";
import { essaisSchema, valeursDesEssais } from "@/lib/formulaires/essais";
import { memeBon, messageBandeau, validerLivraison, type Erreurs } from "@/lib/formulaires/livraison";
import { jourFr } from "@/lib/calculs/cellule";
import { nombreFr } from "@/lib/calculs/format";
import { interrompu, MSG_PANNE, refus, type Recap, type ResultatSimple } from "@/lib/formulaires/resultats";
import { logError } from "@/lib/logger";

const MSG_DISPARUE = "Cette livraison n'existe plus : elle a peut-être été supprimée.";

export type ResultatEnregistrement =
  | { ok: true; id: string; recap: Recap }
  | { ok: false; erreurs: Erreurs; bandeau: string; incertain?: boolean };

const saisieSchema = z.record(z.string(), z.string());
const entree = z.strictObject({
  /** Absent = nouvelle livraison. */
  id: z.string().optional(),
  /** Campagne d'une nouvelle livraison (slug « 2024-2025 »). */
  campagne: z.string().optional(),
  saisie: saisieSchema,
  essais: essaisSchema(saisieSchema),
});

export async function enregistrerLivraison(brut: z.input<typeof entree>): Promise<ResultatEnregistrement> {
  await exigerSession();
  const e = entree.safeParse(brut);
  if (!e.success) return refus(MSG_PANNE);
  const { id, saisie, essais } = e.data;
  let ecritureCommencee = false;

  try {
    const toutes = await chargerCampagnes();
    const actuelle = id ? await lireLivraison(id) : undefined;
    if (id && !actuelle) return refus(MSG_DISPARUE);
    const campagne = actuelle
      ? toutes.find((c) => c.id === actuelle.campagneId)
      : campagneDuSlug(toutes, e.data.campagne);
    if (!campagne) return refus(MSG_PANNE);

    const choix = await chargerChoixLivraison(campagne, actuelle?.cultureId);
    const controles = { campagnes: toutes, dateActuelle: actuelle?.date, numeroActuel: actuelle?.numeroBl };
    const r = validerLivraison(saisie, choix, controles);
    if (!r.ok) return { ok: false, erreurs: r.erreurs, bandeau: messageBandeau(r.erreurs) };

    const precedents = valeursDesEssais(essais, (s) => validerLivraison(s, choix, controles));
    const memesBons = await livraisonsAvecLesBons([r.valeurs.numeroBl, ...precedents.map((p) => p.numeroBl)]);
    const existante = actuelle ?? (essais && retrouverLivraison(memesBons, essais.ecouleMs, precedents));
    const doublon = memesBons.find((l) => l.id !== existante?.id && memeBon(l.numeroBl, r.valeurs.numeroBl));
    if (doublon) {
      const quand = doublon.date ? ` (livraison du ${dateLongue(doublon.date)})` : "";
      const erreurs: Erreurs = { numeroBl: `Ce n° de bon est déjà enregistré${quand}.` };
      return { ok: false, erreurs, bandeau: messageBandeau(erreurs) };
    }

    ecritureCommencee = true;
    const nouvelId = existante ? (await modifierLivraison(existante, r.valeurs), existante.id) : await creerLivraison(r.valeurs);

    const culture = choix.find((c) => c.syntheseId === r.valeurs.syntheseId);
    const champ = culture?.options.find((o) => o.valeur === r.valeurs.assolementId);
    return {
      ok: true,
      id: nouvelId,
      recap: [
        { k: "Date", v: jourFr(r.valeurs.date) },
        { k: "Culture", v: culture?.nom ?? "" },
        { k: "N° BL", v: r.valeurs.numeroBl },
        { k: "Champ", v: champ && champ.valeur ? champ.libelle.split(" — ")[0] : "Aucun" },
        { k: "Poids net", v: `${nombreFr(r.valeurs.poidsNetKg, 0)} kg` },
      ],
    };
  } catch (err) {
    logError("livraisons.enregistrer", err, { id });
    return interrompu(ecritureCommencee);
  }
}

export async function supprimerLivraisonAction(id: string): Promise<ResultatSimple> {
  await exigerSession();
  try {
    if (typeof id !== "string" || !(await lireLivraison(id))) return { ok: false, message: MSG_DISPARUE };
    await supprimerLivraison(id);
    return { ok: true };
  } catch (err) {
    logError("livraisons.supprimer", err, { id });
    return { ok: false, message: "La suppression n'a pas marché, la livraison est toujours là. Réessayez dans un moment." };
  }
}
