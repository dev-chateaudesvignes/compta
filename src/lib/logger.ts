/**
 * Point unique de remontée des erreurs (cf. CLAUDE.md).
 * Écrit un log JSON structuré, lisible dans les logs Vercel.
 * Le jour où on branche un outil de suivi d'erreurs, seul ce fichier change.
 *
 * Ne jamais passer de secret (jeton, mot de passe) dans `donnees`.
 */
export function logError(
  contexte: string,
  erreur: unknown,
  donnees?: Record<string, unknown>,
): void {
  const err =
    erreur instanceof Error
      ? { name: erreur.name, message: erreur.message, stack: erreur.stack }
      : { message: String(erreur) };

  // Seul console.error autorisé du projet.
  console.error(
    JSON.stringify({
      niveau: "error",
      date: new Date().toISOString(),
      contexte,
      erreur: err,
      donnees,
    }),
  );
  signalerAuto(contexte, err.message, [err.stack ?? err.message, donnees ? JSON.stringify(donnees, null, 2) : ""].join("\n\n"));
}

// ---------- Envoi au bug tracker (Signalements, Source « auto ») ----------

const DEJA_ENVOYES = new Map<string, number>();
const DELAI_MS = 10 * 60 * 1000;

/**
 * Envoie l'erreur au bug tracker, sans jamais bloquer ni faire échouer l'appelant.
 * Rien n'est envoyé : dans le navigateur, pendant les tests unitaires, sans BUG_TOKEN / BUG_BASE_ID,
 * ou si la même erreur (contexte + message) est déjà partie il y a moins de 10 minutes.
 * Le bug tracker ne recrée pas un signalement encore ouvert identique (src/lib/bugs/signalements.ts).
 */
function signalerAuto(contexte: string, message: string, details: string): void {
  if (typeof window !== "undefined" || process.env.VITEST || !process.env.BUG_TOKEN || !process.env.BUG_BASE_ID) return;
  const cle = `${contexte}|${message}`;
  const maintenant = Date.now();
  if ((DEJA_ENVOYES.get(cle) ?? 0) > maintenant - DELAI_MS) return;
  DEJA_ENVOYES.set(cle, maintenant);

  const envoyer = async () => {
    try {
      const { creerSignalement, environnementCourant } = await import("@/lib/bugs/signalements");
      await creerSignalement({ message, contexte, details, source: "auto", environnement: environnementCourant() });
    } catch (e) {
      // Pas de logError ici (boucle) : simple trace dans les logs.
      console.warn(JSON.stringify({ niveau: "warn", contexte: "bugs.signalerAuto", message: (e as Error).message }));
    }
  };
  // Sur Vercel, `after` garde la fonction en vie jusqu'à la fin de l'envoi ; hors requête (scripts), envoi simple.
  import("next/server")
    .then(({ after }) => after(envoyer))
    .catch(() => void envoyer());
}

/** Donnée imparfaite tolérée (affichée « à vérifier ») : ne fait pas planter, mais doit se voir dans les logs. */
export function logWarn(contexte: string, donnees?: Record<string, unknown>): void {
  console.warn(
    JSON.stringify({ niveau: "warn", date: new Date().toISOString(), contexte, donnees }),
  );
}
