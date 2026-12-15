"use server";
/**
 * Enregistrer / supprimer une sortie de stock (usages d'un N° sortie). Chaque action vérifie la session et relit la
 * base. Plusieurs requêtes : si l'une échoue (`incertain`), le navigateur joint l'essai à l'envoi suivant, qui termine
 * le travail sans doublon (src/lib/donnees/formulaire-usage.ts).
 */
import { z } from "zod";
import { lireParIds } from "@/lib/airtable/acces";
import { stockProduit as defStock } from "@/lib/airtable/schemas/stock-produit";
import { exigerSession } from "@/lib/auth/session";
import { nombreFr } from "@/lib/calculs/format";
import { estClose } from "@/lib/calculs/stock";
import { chargerCampagnes, slugCampagne } from "@/lib/donnees/campagnes";
import {
  chargerContexteUsage,
  enregistrerSortie,
  lireSortie,
  retrouverSortie,
  supprimerSortie,
} from "@/lib/donnees/formulaire-usage";
import { saisieUsageSchema, validerUsage, type ErreursUsage } from "@/lib/formulaires/usage";
import { essaisSchema } from "@/lib/formulaires/essais";
import { logError } from "@/lib/logger";

const MSG_PANNE = "L'enregistrement n'a pas marché, rien n'a été changé. Réessayez dans un moment.";
const MSG_DISPARU = "Cet usage n'existe plus : il a peut-être été supprimé.";
const MSG_PARTIEL =
  "L'enregistrement s'est arrêté en route. Cliquez de nouveau sur « Enregistrer » pour le terminer : rien ne sera compté deux fois.";
const MSG_CLOSE = "La campagne est terminée : ses sorties de stock ne se changent plus.";
const eur = (x: number) => `${nombreFr(x, 2)} €`;
const qte = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 3 });
const dateFr = (iso: string) => iso.split("-").reverse().join("/");
const NUMERO = /^(S-\d{4}-\d{1,6}|rec[A-Za-z0-9]{14})$/;

export type ResultatUsage =
  | { ok: true; recap: { k: string; v: string }[] }
  | { ok: false; erreurs: ErreursUsage; bandeau: string | null; incertain?: boolean; aConfirmer?: boolean };

const entree = z.strictObject({
  /** Sortie existante (Modifier) ; absent = Nouvel usage. */
  numero: z.string().regex(NUMERO).optional(),
  campagne: z.string().max(40),
  /** Contrôler sans rien écrire : la question de campagne reste à poser (S-18). */
  controler: z.boolean(),
  saisie: saisieUsageSchema,
  essais: essaisSchema(saisieUsageSchema),
});

export async function enregistrerUsageAction(brut: z.input<typeof entree>): Promise<ResultatUsage> {
  await exigerSession();
  const e = entree.safeParse(brut);
  if (!e.success) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };
  const { numero, saisie, essais } = e.data;
  let ecritureCommencee = false;
  try {
    const toutes = await chargerCampagnes();
    let existants = numero ? await lireSortie(numero) : [];
    if (numero && !existants.length) return { ok: false, erreurs: {}, bandeau: MSG_DISPARU };
    // Campagne : celle du stock de la sortie (Modifier), sinon celle de la page.
    const stockAvant = existants[0]?.stockProduit ? (await lireParIds(defStock, [existants[0].stockProduit]))[0] : undefined;
    const campagne = stockAvant?.campagne
      ? toutes.find((c) => c.id === stockAvant.campagne)
      : toutes.find((c) => c.nom && slugCampagne(c.nom) === e.data.campagne);
    if (!campagne || campagne.anneeDeRecolte === undefined) return { ok: false, erreurs: {}, bandeau: MSG_PANNE };

    const ctx = await chargerContexteUsage(campagne);
    if (!numero && essais) existants = await retrouverSortie(campagne.anneeDeRecolte, essais, ctx);
    const controles = {
      ...ctx,
      campagne,
      campagnes: toutes,
      dateActuelle: numero ? existants.find((u) => u.date)?.date : undefined,
      remplace: existants.length ? (existants[0].numeroSortie ?? existants[0].id) : null,
    };
    const r = validerUsage(saisie, controles);
    // Juste à une date de la campagne : c'est la date qui ne va pas (ex. avant l'arrivée du stock), la question passe avant.
    if (e.data.controler && (r.ok || (campagne.dateDeFin && validerUsage({ ...saisie, date: campagne.dateDeFin }, controles).ok)))
      return { ok: false, erreurs: {}, bandeau: null, aConfirmer: true };
    if (!r.ok) return r;

    ecritureCommencee = true;
    const autres = await enregistrerSortie(campagne.anneeDeRecolte, existants, r.valeurs);

    const v = r.valeurs;
    const stock = ctx.stocks.find((s) => s.id === v.stockProduitId);
    const unite = stock?.unite ? ` ${stock.unite}` : "";
    const nomCulture = (id: string) => ctx.cultures.find((c) => c.syntheseId === id)?.nom ?? "";
    return {
      ok: true,
      recap: [
        { k: "Date", v: dateFr(v.date) },
        { k: "Produit", v: stock?.nomProduit ?? "" },
        { k: "Quantité", v: `${qte(v.quantite)}${unite}` },
        { k: "Cultures", v: v.parts.map((p) => `${nomCulture(p.syntheseId)} ${qte(p.quantite)}${unite}`).join(", ") },
        { k: "Valeur", v: eur(v.valeurEur) },
        ...(autres ? [{ k: "Autres sorties recalculées", v: String(autres) }] : []),
      ],
    };
  } catch (err) {
    logError("usages.enregistrer", err, { numero });
    return { ok: false, erreurs: {}, bandeau: ecritureCommencee ? MSG_PARTIEL : MSG_PANNE, incertain: ecritureCommencee };
  }
}

export type ResultatSuppression = { ok: true } | { ok: false; message: string };

export async function supprimerUsageAction(numero: string): Promise<ResultatSuppression> {
  await exigerSession();
  if (typeof numero !== "string" || !NUMERO.test(numero)) return { ok: false, message: MSG_PANNE };
  try {
    const existants = await lireSortie(numero);
    if (!existants.length) return { ok: false, message: MSG_DISPARU };
    const stock = existants[0].stockProduit ? (await lireParIds(defStock, [existants[0].stockProduit]))[0] : undefined;
    const campagne = (await chargerCampagnes()).find((c) => c.id === stock?.campagne);
    if (estClose(campagne)) return { ok: false, message: MSG_CLOSE };
    await supprimerSortie(numero);
    return { ok: true };
  } catch (err) {
    logError("usages.supprimer", err, { numero });
    return {
      ok: false,
      message: "La suppression s'est arrêtée en route. Cliquez de nouveau sur « Oui, supprimer » pour la terminer.",
    };
  }
}
