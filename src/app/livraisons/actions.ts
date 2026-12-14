"use server";
/**
 * Enregistrer / supprimer une livraison. Chaque action vérifie la session, relit la base
 * (cultures de la campagne, n° BL déjà pris), puis écrit en UNE requête (création, mise à jour ou suppression) :
 * une erreur ne laisse jamais la base à moitié écrite.
 */
import { z } from "zod";
import { exigerSession } from "@/lib/auth/session";
import { chargerCampagnes, slugCampagne } from "@/lib/donnees/campagnes";
import { dateLongue } from "@/lib/donnees/dates";
import {
  chargerChoixLivraison,
  creerLivraison,
  lireLivraison,
  livraisonAvecLeBon,
  modifierLivraison,
  supprimerLivraison,
} from "@/lib/donnees/formulaire-livraison";
import { messageBandeau, validerLivraison, type Erreurs } from "@/lib/formulaires/livraison";
import { nombreFr } from "@/lib/calculs/format";
import { logError } from "@/lib/logger";

const MSG_PANNE = "L'enregistrement n'a pas marché, rien n'a été changé. Réessayez dans un moment.";
const MSG_DISPARUE = "Cette livraison n'existe plus : elle a peut-être été supprimée.";

export type ResultatEnregistrement =
  | { ok: true; id: string; recap: { k: string; v: string }[] }
  | { ok: false; erreurs: Erreurs; bandeau: string };

const entree = z.strictObject({
  /** Absent = nouvelle livraison. */
  id: z.string().optional(),
  /** Campagne d'une nouvelle livraison (slug « 2024-2025 »). */
  campagne: z.string().optional(),
  saisie: z.record(z.string(), z.string()),
});

const echec = (bandeau: string): ResultatEnregistrement => ({ ok: false, erreurs: {}, bandeau });

export async function enregistrerLivraison(brut: z.input<typeof entree>): Promise<ResultatEnregistrement> {
  await exigerSession();
  const e = entree.safeParse(brut);
  if (!e.success) return echec(MSG_PANNE);
  const { id, saisie } = e.data;

  try {
    const toutes = await chargerCampagnes();
    const actuelle = id ? await lireLivraison(id) : undefined;
    if (id && !actuelle) return echec(MSG_DISPARUE);
    const campagne = actuelle
      ? toutes.find((c) => c.id === actuelle.campagneId)
      : toutes.find((c) => c.nom && slugCampagne(c.nom) === e.data.campagne);
    if (!campagne) return echec(MSG_PANNE);

    const choix = await chargerChoixLivraison(campagne, actuelle?.cultureId);
    const r = validerLivraison(saisie, choix);
    if (!r.ok) return { ok: false, erreurs: r.erreurs, bandeau: messageBandeau(r.erreurs) };

    const doublon = await livraisonAvecLeBon(r.valeurs.numeroBl, id);
    if (doublon) {
      const quand = doublon.date ? ` (livraison du ${dateLongue(doublon.date)})` : "";
      const erreurs: Erreurs = { numeroBl: `Ce n° de bon est déjà enregistré${quand}.` };
      return { ok: false, erreurs, bandeau: messageBandeau(erreurs) };
    }

    const nouvelId = actuelle ? (await modifierLivraison(actuelle, r.valeurs), actuelle.id) : await creerLivraison(r.valeurs);

    const culture = choix.find((c) => c.syntheseId === r.valeurs.syntheseId);
    const champ = culture?.options.find((o) => o.valeur === r.valeurs.assolementId);
    return {
      ok: true,
      id: nouvelId,
      recap: [
        { k: "Date", v: r.valeurs.date.split("-").reverse().join("/") },
        { k: "Culture", v: culture?.nom ?? "" },
        { k: "N° BL", v: r.valeurs.numeroBl },
        { k: "Champ", v: champ && champ.valeur ? champ.libelle.split(" — ")[0] : "Aucun" },
        { k: "Poids net", v: `${nombreFr(r.valeurs.poidsNetKg, 0)} kg` },
      ],
    };
  } catch (err) {
    logError("livraisons.enregistrer", err, { id });
    return echec(MSG_PANNE);
  }
}

export type ResultatSuppression = { ok: true } | { ok: false; message: string };

export async function supprimerLivraisonAction(id: string): Promise<ResultatSuppression> {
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
