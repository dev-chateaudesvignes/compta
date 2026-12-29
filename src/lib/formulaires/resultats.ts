/** Réponses des server actions : messages et formes communs à tous les écrans. Pur. */

/** Récapitulatif montré après l'enregistrement (`k` : libellé, `v` : valeur). */
export type Recap = { k: string; v: string }[];
export type ResultatSimple = { ok: true } | { ok: false; message: string };

export const MSG_PANNE = "L'enregistrement n'a pas marché, rien n'a été changé. Réessayez dans un moment.";
const MSG_PARTIEL =
  "L'enregistrement s'est arrêté en route. Cliquez de nouveau sur « Enregistrer » pour le terminer : rien ne sera compté deux fois.";
export const MSG_SUPPRESSION_PARTIELLE = "La suppression s'est arrêtée en route. Cliquez de nouveau sur « Oui, supprimer » pour la terminer.";

/** Formulaire refusé en bloc : aucune case en rouge, un message dans le bandeau. */
export const refus = (bandeau: string) => ({ ok: false as const, erreurs: {}, bandeau });

/** Erreur pendant l'enregistrement : `incertain` si une écriture avait commencé (l'envoi suivant la reprend). */
export const interrompu = (ecritureCommencee: boolean) => ({
  ...refus(ecritureCommencee ? MSG_PARTIEL : MSG_PANNE),
  incertain: ecritureCommencee,
});
