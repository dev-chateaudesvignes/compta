/**
 * « Cet achat a été modifié entre-temps » (signalement C-06) : le formulaire garde l'état de la facture à son ouverture ;
 * à l'enregistrement, le serveur le compare à la base et refuse d'écraser la modification d'un autre. Après un
 * enregistrement arrêté en route, la base est à moitié écrite par NOTRE essai : chaque valeur doit alors être celle du
 * départ ou celle d'un de nos essais. Pur.
 */
import { z } from "zod";
import type { AchatEcrit } from "./achat";

const valeur = z.string().max(600);
export const empreinteSchema = z.record(
  z.string().max(30),
  z.strictObject({ champs: z.array(valeur).max(20), usages: z.array(valeur).max(60) }),
);
/** Ligne d'achat → ses champs et ses usages (« ligne Synthèse|centimes »), en texte. */
export type EmpreinteFacture = z.infer<typeof empreinteSchema>;

type LigneLue = {
  id: string;
  date?: string;
  fournisseur?: string;
  numeroFacture?: string;
  totalFactureEur?: number;
  type?: string;
  famille?: string;
  quantite?: number;
  montantProduitEur?: number;
  taxesEur?: number;
  destination?: string;
  libelle?: string;
};
type UsageLu = { achat?: string; synthese?: string; montantEur?: number };

const t = (x: string | null | undefined) => x ?? "";
const n = (x: number | null | undefined, f: number) => (x === null || x === undefined ? "" : String(Math.round(x * f)));
const usage = (synthese: string | undefined, eur: number | undefined) => `${t(synthese)}|${n(eur, 100)}`;

export function empreinteFacture(lignes: readonly LigneLue[], usages: readonly UsageLu[], produitDeLigne: Readonly<Record<string, string>>): EmpreinteFacture {
  return Object.fromEntries(
    lignes.map((a) => [
      a.id,
      {
        champs: [
          t(a.date), t(a.fournisseur), t(a.numeroFacture), n(a.totalFactureEur, 100), t(a.type), t(a.famille), t(produitDeLigne[a.id]),
          n(a.quantite, 1000), n(a.montantProduitEur, 100), n(a.taxesEur, 100), t(a.destination), t(a.libelle),
        ],
        usages: usages.filter((u) => u.achat === a.id).map((u) => usage(u.synthese, u.montantEur)).sort(),
      },
    ]),
  );
}

/** Ligne voulue par un essai ; null = valeur décidée par le serveur (nouveau produit, libellé du produit). */
function champsVoulus(v: AchatEcrit, l: AchatEcrit["lignes"][number]): (string | null)[] {
  return [
    v.date, t(v.fournisseur), t(v.numeroFacture), n(v.totalFactureEur, 100), l.type, l.famille,
    !l.produit ? "" : "id" in l.produit ? l.produit.id : null,
    n(l.quantite, 1000), n(l.montantProduitEur, 100), n(l.taxesEur, 100), t(l.destination), l.libelle ?? null,
  ];
}

/** La base est-elle telle qu'à l'ouverture, aux écritures de nos propres essais près ? */
export function compatible(depart: EmpreinteFacture, actuelle: EmpreinteFacture, essais: readonly AchatEcrit[]): boolean {
  const voulues = essais.flatMap((v) => v.lignes.map((l) => ({ achatId: l.achatId, champs: champsVoulus(v, l), usages: new Set(l.usages?.map((u) => usage(u.syntheseId, u.montantEur))) })));
  for (const id of Object.keys(depart)) {
    // Ligne disparue : retirée par un de nos essais, sinon par un autre.
    if (!actuelle[id] && !essais.some((v) => !v.lignes.some((l) => l.achatId === id))) return false;
  }
  for (const [id, a] of Object.entries(actuelle)) {
    const d = depart[id];
    const candidates = voulues.filter((l) => (d ? l.achatId === id : !l.achatId));
    const champOk = (x: string, i: number) => d?.champs[i] === x || candidates.some((c) => c.champs[i] === null || c.champs[i] === x);
    if (!a.champs.every(champOk)) return false;
    if (!a.usages.every((u) => d?.usages.includes(u) || candidates.some((c) => c.usages.has(u)))) return false;
    // Usage disparu : seulement si un de nos essais ne le voulait plus.
    if (d && !d.usages.every((u) => a.usages.includes(u) || candidates.some((c) => !c.usages.has(u)))) return false;
  }
  return true;
}
