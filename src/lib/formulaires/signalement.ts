/** Bouton « Un problème, une remarque ? » : choix proposés, et ce qui est écrit dans le bug tracker. Pur. */
import { z } from "zod";

/** `code` : mis en tête du message (le bug tracker n'a pas de colonne « type »). */
export const TYPES_SIGNALEMENT = [
  { type: "bug", libelle: "Problème", code: "BUG" },
  { type: "chiffre", libelle: "Chiffre faux", code: "CHIFFRE À VÉRIFIER" },
  { type: "remarque", libelle: "Remarque", code: "REMARQUE" },
] as const;

export const PAGE_GENERALE = "Tout le site (général)";

/** Écrans, du plus précis au plus général : le premier motif qui correspond à l'adresse donne la page proposée. */
const ECRANS: { rubrique: string; page: string; motif: RegExp }[] = [
  { rubrique: "Synthèse", page: "Compte d'exploitation prévisionnel", motif: /^\/previsionnel/ },
  { rubrique: "Synthèse", page: "Historique", motif: /^\/historique/ },
  { rubrique: "Synthèse", page: "Nouvelle campagne", motif: /^\/nouvelle-campagne/ },
  { rubrique: "Synthèse", page: "Synthèse (compte réel)", motif: /^\/$/ },
  { rubrique: "Livraisons", page: "Nouvelle livraison", motif: /^\/livraisons\/nouvelle/ },
  { rubrique: "Livraisons", page: "Modifier une livraison", motif: /^\/livraisons\/.+\/modifier/ },
  { rubrique: "Livraisons", page: "Liste des livraisons", motif: /^\/livraisons/ },
  { rubrique: "Ventes", page: "Nouvelle aide PAC", motif: /^\/ventes\/aide-pac\/nouvelle/ },
  { rubrique: "Ventes", page: "Modifier une aide PAC", motif: /^\/ventes\/aide-pac\/.+\/modifier/ },
  { rubrique: "Ventes", page: "Nouvelle vente", motif: /^\/ventes\/nouvelle/ },
  { rubrique: "Ventes", page: "Modifier une vente", motif: /^\/ventes\/.+\/modifier/ },
  { rubrique: "Ventes", page: "Liste des ventes", motif: /^\/ventes/ },
  { rubrique: "Achats", page: "Nouvel achat", motif: /^\/achats\/nouvel/ },
  { rubrique: "Achats", page: "Modifier un achat", motif: /^\/achats\/.+\/modifier/ },
  { rubrique: "Achats", page: "Liste des achats et stock", motif: /^\/achats/ },
  { rubrique: "Usages", page: "Nouvel usage", motif: /^\/usages\/nouvel/ },
  { rubrique: "Usages", page: "Modifier un usage", motif: /^\/usages\/.+\/modifier/ },
  { rubrique: "Usages", page: "Liste des usages", motif: /^\/usages/ },
  { rubrique: "Admin", page: "Nouvelle parcelle ou modifier une parcelle", motif: /^\/admin\/parcelles/ },
  { rubrique: "Admin", page: "Nouveau champ ou modifier un champ", motif: /^\/admin\/champs/ },
  { rubrique: "Admin", page: "Parcelles, champs, assolement, cultures", motif: /^\/admin/ },
];

export const RUBRIQUES = [...new Set(ECRANS.map((e) => e.rubrique))].map((rubrique) => ({
  rubrique,
  pages: ECRANS.filter((e) => e.rubrique === rubrique).map((e) => e.page),
}));

export const pageDeLAdresse = (chemin: string) => ECRANS.find((e) => e.motif.test(chemin))?.page ?? PAGE_GENERALE;

export const saisieSignalementSchema = z.strictObject({
  type: z.enum(TYPES_SIGNALEMENT.map((t) => t.type)).nullable(),
  page: z.string().max(100),
  texte: z.string().max(5000),
  /** Relevé par le navigateur, pour retrouver le problème. */
  adresse: z.string().max(500),
  ecran: z.string().max(40),
});
export type SaisieSignalement = z.infer<typeof saisieSignalementSchema>;
export type ErreursSignalement = { type?: string; texte?: string };

export function validerSignalement(
  s: SaisieSignalement,
  technique: { base: string; navigateur: string },
): { ok: true; message: string; contexte: string; details: string } | { ok: false; erreurs: ErreursSignalement } {
  const type = TYPES_SIGNALEMENT.find((t) => t.type === s.type);
  const texte = s.texte.trim();
  if (!type || !texte)
    return { ok: false, erreurs: { ...(!type && { type: "Choisissez une réponse." }), ...(!texte && { texte: "Écrivez votre message." }) } };
  const ecran = ECRANS.find((e) => e.page === s.page);
  return {
    ok: true,
    message: `[${type.code}] ${texte}`,
    contexte: ecran ? `${ecran.rubrique} › ${ecran.page}` : PAGE_GENERALE,
    details: [
      texte,
      "",
      "--- Envoyé avec le bouton du site",
      `Type : ${type.libelle}`,
      `Page ouverte : ${s.adresse}`,
      `Base : ${technique.base}`,
      `Écran : ${s.ecran}`,
      `Navigateur : ${technique.navigateur.slice(0, 300)}`,
    ].join("\n"),
  };
}
