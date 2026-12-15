"use server";
/**
 * Enregistrer / supprimer une vente ou une aide PAC. Chaque action vérifie la session et relit la base.
 * Une écriture sans réponse est `incertain` : le navigateur joint l'essai à l'envoi suivant, qui reprend ce qui a été
 * écrit au lieu de créer un doublon.
 */
import { z } from "zod";
import { exigerSession } from "@/lib/auth/session";
import { culturesAidePac } from "@/lib/calculs/ventes";
import { nombreFr } from "@/lib/calculs/format";
import { chargerCampagnes, slugCampagne } from "@/lib/donnees/campagnes";
import {
  chargerContexteVente,
  creerVente,
  enregistrerAidePac,
  lireAidePac,
  lireVente,
  modifierVente,
  retrouverAidePac,
  retrouverVente,
  supprimerAidePac,
  supprimerVente,
} from "@/lib/donnees/formulaire-vente";
import { validerAidePac, validerVente, type ErreursAidePac, type ErreursVente } from "@/lib/formulaires/vente";
import { essaisSchema } from "@/lib/formulaires/essais";
import { logError } from "@/lib/logger";
import { culturesVente } from "./_formulaire/cultures";

const MSG_PANNE = "L'enregistrement n'a pas marché, rien n'a été changé. Réessayez dans un moment.";
const MSG_PARTIEL =
  "L'enregistrement s'est arrêté en route. Cliquez de nouveau sur « Enregistrer » pour le terminer : rien ne sera compté deux fois.";
const MSG_DISPARUE = "Cette vente n'existe plus : elle a peut-être été supprimée.";
const eur = (x: number) => `${nombreFr(x, 2)} €`;
const dateFr = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "—");

type Recap = { k: string; v: string }[];

async function campagneDe(slug?: string, id?: string) {
  const toutes = await chargerCampagnes();
  const campagne = id ? toutes.find((c) => c.id === id) : toutes.find((c) => c.nom && slugCampagne(c.nom) === slug);
  return { campagne, toutes };
}

// ---------- Vente ----------

export type ResultatVente = { ok: true; recap: Recap } | { ok: false; erreurs: ErreursVente; bandeau: string; incertain?: boolean };

const saisieVente = z.record(z.string(), z.string());
const entreeVente = z.strictObject({
  id: z.string().optional(),
  campagne: z.string().optional(),
  saisie: saisieVente,
  essais: essaisSchema(saisieVente),
});

export async function enregistrerVente(brut: z.input<typeof entreeVente>): Promise<ResultatVente> {
  await exigerSession();
  const e = entreeVente.safeParse(brut);
  if (!e.success) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
  const { id, saisie, essais } = e.data;
  let ecritureCommencee = false;
  try {
    const actuelle = id ? await lireVente(id) : undefined;
    if (id && !actuelle) return { ok: false, erreurs: {}, bandeau: MSG_DISPARUE };
    if (actuelle?.type === "Aides PAC") return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
    const { campagne, toutes } = await campagneDe(e.data.campagne, actuelle?.campagneId);
    if (!campagne) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };

    const { synthese, ventes } = await chargerContexteVente(campagne);
    const cultures = culturesVente(synthese, actuelle?.synthese);
    const quantiteFacultative = actuelle?.type === "Vente de grain" && actuelle.quantiteNetteT === undefined;
    const controles = { quantiteFacultative, campagnes: toutes, dateActuelle: actuelle?.date };
    const r = validerVente(saisie, cultures, controles);
    if (!r.ok) return r;

    const precedents = (essais?.saisies ?? []).flatMap((s) => {
      const x = validerVente(s, cultures, controles);
      return x.ok ? [x.valeurs] : [];
    });
    const dejaEcrite = actuelle ?? (essais && retrouverVente(ventes, essais.ecouleMs, precedents));
    ecritureCommencee = true;
    if (dejaEcrite) await modifierVente(dejaEcrite, r.valeurs);
    else await creerVente(r.valeurs);

    const v = r.valeurs;
    const net = v.montantBrutEur - (v.taxesEur ?? 0) - (v.cotisationsEur ?? 0);
    return {
      ok: true,
      recap: [
        { k: "Type", v: v.type },
        { k: "Date", v: dateFr(v.date) },
        { k: "Culture", v: cultures.find((c) => c.syntheseId === v.syntheseId)?.nom ?? "" },
        ...(v.quantiteNetteT !== null ? [{ k: "Quantité nette", v: `${nombreFr(v.quantiteNetteT, 3).replace(/,?0+$/, "")} t` }] : []),
        { k: "Montant net", v: eur(net) },
      ],
    };
  } catch (err) {
    logError("ventes.enregistrer", err, { id });
    return { ok: false, erreurs: {}, bandeau: ecritureCommencee ? MSG_PARTIEL : MSG_PANNE, incertain: ecritureCommencee };
  }
}

export type ResultatSuppression = { ok: true } | { ok: false; message: string };

export async function supprimerVenteAction(id: string): Promise<ResultatSuppression> {
  await exigerSession();
  try {
    const v = typeof id === "string" ? await lireVente(id) : undefined;
    if (!v) return { ok: false, message: MSG_DISPARUE };
    // Une part d'aide PAC se supprime avec toute l'aide, dans l'écran de l'aide.
    if (v.type === "Aides PAC") return { ok: false, message: "Une aide PAC se supprime depuis « Modifier l'aide PAC »." };
    await supprimerVente(id);
    return { ok: true };
  } catch (err) {
    logError("ventes.supprimer", err, { id });
    return { ok: false, message: "La suppression n'a pas marché, la vente est toujours là. Réessayez dans un moment." };
  }
}

// ---------- Aide PAC ----------

export type ResultatAidePac =
  | { ok: true; recap: Recap }
  | { ok: false; erreurs: ErreursAidePac; bandeau: string; incertain?: boolean };

const saisieAide = z.strictObject({
  date: z.string().optional(),
  montantEur: z.string().optional(),
  parts: z.record(z.string(), z.string()).optional(),
});
const entreeAide = z.strictObject({
  /** Absent = nouvelle aide (le n° est donné par le serveur). */
  numero: z.string().regex(/^PAC-\d{4}-\d+$/).optional(),
  campagne: z.string(),
  saisie: saisieAide,
  essais: essaisSchema(saisieAide),
});

export async function enregistrerAidePacAction(brut: z.input<typeof entreeAide>): Promise<ResultatAidePac> {
  await exigerSession();
  const e = entreeAide.safeParse(brut);
  if (!e.success) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
  const { numero, essais } = e.data;
  let ecritureCommencee = false;
  try {
    const { campagne, toutes } = await campagneDe(e.data.campagne);
    if (!campagne || campagne.anneeDeRecolte === undefined) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
    const { synthese, ventes } = await chargerContexteVente(campagne);
    const cultures = culturesAidePac(synthese);
    const controles = { campagnes: toutes, dateActuelle: numero ? ventes.find((v) => v.numeroAidePac === numero && v.date)?.date : undefined };
    const r = validerAidePac(e.data.saisie, cultures, controles);
    if (!r.ok) return r;

    const precedents = (essais?.saisies ?? []).flatMap((s) => {
      const x = validerAidePac(s, cultures, controles);
      return x.ok ? [x.valeurs] : [];
    });
    const reprise = essais ? retrouverAidePac(ventes, essais.ecouleMs, precedents) : [];
    ecritureCommencee = true;
    await enregistrerAidePac(numero ? { numero } : { anneeRecolte: campagne.anneeDeRecolte, reprise }, r.valeurs);

    const nom = new Map(cultures.map((c) => [c.syntheseId, c.nom]));
    return {
      ok: true,
      recap: [
        { k: "Date", v: dateFr(r.valeurs.date) },
        { k: "Montant", v: eur(r.valeurs.montantEur) },
        ...r.valeurs.parts.map((p) => ({ k: nom.get(p.syntheseId) ?? "", v: eur(p.montantEur) })),
      ],
    };
  } catch (err) {
    logError("ventes.enregistrerAidePac", err, { numero });
    return { ok: false, erreurs: {}, bandeau: ecritureCommencee ? MSG_PARTIEL : MSG_PANNE, incertain: ecritureCommencee };
  }
}

export async function supprimerAidePacAction(numero: string): Promise<ResultatSuppression> {
  await exigerSession();
  if (typeof numero !== "string" || !/^PAC-\d{4}-\d+$/.test(numero)) return { ok: false, message: MSG_PANNE };
  try {
    const { parts } = await lireAidePac(numero);
    if (parts.length === 0) return { ok: false, message: "Cette aide PAC n'existe plus." };
    await supprimerAidePac(numero);
    return { ok: true };
  } catch (err) {
    logError("ventes.supprimerAidePac", err, { numero });
    return {
      ok: false,
      message: "La suppression s'est arrêtée en route. Cliquez de nouveau sur « Oui, supprimer » pour la terminer.",
    };
  }
}
