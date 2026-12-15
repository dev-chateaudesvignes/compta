"use server";
/**
 * Enregistrer / supprimer un achat (une facture = ses lignes, leurs usages, leurs Stock produit). Chaque action
 * vérifie la session et relit la base. Plusieurs requêtes : si l'une échoue (`incertain`), le navigateur joint l'essai à
 * l'envoi suivant, qui termine le travail sans doublon (src/lib/donnees/formulaire-achat.ts).
 */
import { z } from "zod";
import { exigerSession } from "@/lib/auth/session";
import { nombreFr } from "@/lib/calculs/format";
import { chargerCampagnes, slugCampagne } from "@/lib/donnees/campagnes";
import {
  chargerContexteAchat,
  empreinteDe,
  enregistrerAchat,
  LignesDisparues,
  lireFacture,
  retrouverFacture,
  supprimerAchat,
} from "@/lib/donnees/formulaire-achat";
import { saisieAchatSchema, validerAchat, type ErreursAchat } from "@/lib/formulaires/achat";
import { compatible, empreinteSchema } from "@/lib/formulaires/empreinte-achat";
import { essaisSchema } from "@/lib/formulaires/essais";
import { logError } from "@/lib/logger";

const MSG_PANNE = "L'enregistrement n'a pas marché, rien n'a été changé. Réessayez dans un moment.";
const MSG_DISPARU = "Cet achat n'existe plus : il a peut-être été supprimé.";
const MSG_LIGNE_DISPARUE = "Une ligne de cette facture a été supprimée entre-temps. Revenez aux achats et rouvrez la facture.";
const MSG_PARTIEL =
  "L'enregistrement s'est arrêté en route. Cliquez de nouveau sur « Enregistrer » pour le terminer : rien ne sera compté deux fois.";
const MSG_CHANGE = "Cet achat a été modifié entre-temps. Rechargez la page.";
const MSG_REPORT = "Un report de stock ne se modifie pas ici.";
const eur = (x: number) => `${nombreFr(x, 2)} €`;
const dateFr = (iso: string) => iso.split("-").reverse().join("/");

export type ResultatAchat =
  | { ok: true; recap: { k: string; v: string }[] }
  | { ok: false; erreurs: ErreursAchat; bandeau: string | null; incertain?: boolean; aConfirmer?: boolean };

const entree = z.strictObject({
  /** Facture existante (Modifier) ; absente = Nouvel achat. */
  cle: z.string().regex(/^[\w-]{1,40}$/).optional(),
  campagne: z.string().max(40),
  /** Contrôler sans rien écrire : la question de campagne reste à poser (S-18). */
  controler: z.boolean(),
  fournisseurInitial: z.string().max(500).optional(),
  saisie: saisieAchatSchema,
  /** Modifier : la facture telle qu'elle était à l'ouverture du formulaire. */
  depart: empreinteSchema.optional(),
  essais: essaisSchema(saisieAchatSchema),
});

export async function enregistrerAchatAction(brut: z.input<typeof entree>): Promise<ResultatAchat> {
  await exigerSession();
  const e = entree.safeParse(brut);
  if (!e.success) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
  const { cle, saisie, fournisseurInitial, depart, essais } = e.data;
  let ecritureCommencee = false;
  try {
    const toutes = await chargerCampagnes();
    const facture = cle ? await lireFacture(cle) : undefined;
    if (facture && !facture.lignes.length) return { ok: false, erreurs: {}, bandeau: MSG_DISPARU };
    if (facture?.lignes.some((a) => a.type === "Report stock")) return { ok: false, erreurs: {}, bandeau: MSG_REPORT };
    // Campagne : celle de la facture (Modifier), sinon celle de la page.
    const campagne = facture?.campagneId
      ? toutes.find((c) => c.id === facture.campagneId)
      : toutes.find((c) => c.nom && slugCampagne(c.nom) === e.data.campagne);
    if (!campagne || campagne.anneeDeRecolte === undefined) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };

    const ctx = await chargerContexteAchat(campagne);
    const controles = {
      ...ctx,
      campagnes: toutes,
      dateActuelle: facture?.lignes.find((a) => a.date)?.date,
      sansProduit: new Map(
        (facture?.lignes ?? []).filter((a) => !facture!.produitDeLigne[a.id]).map((a) => [a.id, { type: a.type, famille: a.famille }]),
      ),
    };
    const precedents = (essais?.saisies ?? []).flatMap((s) => {
      const x = validerAchat(s, controles);
      return x.ok ? [x.valeurs] : [];
    });
    if (facture && depart && !compatible(depart, empreinteDe(facture), precedents)) return { ok: false, erreurs: {}, bandeau: MSG_CHANGE };
    const r = validerAchat(saisie, controles);
    if (!r.ok) return r;
    if (e.data.controler) return { ok: false, erreurs: {}, bandeau: null, aConfirmer: true };

    const reprise =
      !cle && essais && precedents.length ? await retrouverFacture(campagne.anneeDeRecolte, essais.ecouleMs, precedents) : undefined;
    ecritureCommencee = true;
    const { autres } = await enregistrerAchat({ cle, reprise, campagne, voulu: r.valeurs, fournisseurInitial: cle ? fournisseurInitial : undefined });

    const v = r.valeurs;
    const total = v.lignes.reduce((a, l) => a + Math.round((l.montantProduitEur + (l.taxesEur ?? 0)) * 100), 0) / 100;
    return {
      ok: true,
      recap: [
        { k: "Date", v: dateFr(v.date) },
        { k: "Facture", v: v.fournisseur },
        { k: "Lignes", v: String(v.lignes.length) },
        { k: "Total", v: eur(total) },
        ...(autres ? [{ k: "Sorties de stock recalculées", v: String(autres) }] : []),
      ],
    };
  } catch (err) {
    if (err instanceof LignesDisparues) return { ok: false, erreurs: {}, bandeau: MSG_LIGNE_DISPARUE };
    logError("achats.enregistrer", err, { cle });
    return { ok: false, erreurs: {}, bandeau: ecritureCommencee ? MSG_PARTIEL : MSG_PANNE, incertain: ecritureCommencee };
  }
}

export type ResultatSuppression = { ok: true } | { ok: false; message: string };

export async function supprimerAchatAction(cle: string): Promise<ResultatSuppression> {
  await exigerSession();
  if (typeof cle !== "string" || !/^[\w-]{1,40}$/.test(cle)) return { ok: false, message: MSG_PANNE };
  try {
    const facture = await lireFacture(cle);
    if (!facture.lignes.length) return { ok: false, message: MSG_DISPARU };
    if (facture.lignes.some((a) => a.type === "Report stock")) return { ok: false, message: MSG_REPORT };
    await supprimerAchat(cle);
    return { ok: true };
  } catch (err) {
    logError("achats.supprimer", err, { cle });
    return {
      ok: false,
      message: "La suppression s'est arrêtée en route. Cliquez de nouveau sur « Oui, supprimer » pour la terminer.",
    };
  }
}
