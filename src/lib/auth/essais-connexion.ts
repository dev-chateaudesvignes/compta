/**
 * Mauvais mots de passe : 3 essais, puis 15 minutes de blocage par adresse internet (décision du 15/12/2026, X-01).
 *
 * Compteur EN MÉMOIRE : juste avec un seul serveur. Sur Vercel, chaque instance a le sien et il disparaît quand elle
 * s'arrête : le blocage y freine sans être garanti. Stockage commun à choisir par Nardis ; seules ces trois fonctions
 * changeront.
 */
const ESSAIS_MAX = 3;

/** Durée réglable (tests) ; 0 = pas de blocage. */
function dureeMs(): number {
  const t = process.env.CONNEXION_BLOCAGE_MINUTES?.trim();
  const n = t ? Number(t) : Number.NaN;
  return (Number.isFinite(n) && n >= 0 ? n : 15) * 60_000;
}

const echecs = new Map<string, { nombre: number; dernier: number }>();

function actuel(adresse: string, maintenant: number) {
  const e = echecs.get(adresse);
  if (e && maintenant - e.dernier >= dureeMs()) {
    echecs.delete(adresse);
    return undefined;
  }
  return e;
}

/** Minutes à attendre avant un nouvel essai ; 0 = pas bloqué. */
export function minutesDeBlocage(adresse: string, maintenant = Date.now()): number {
  const e = actuel(adresse, maintenant);
  return e && e.nombre >= ESSAIS_MAX ? Math.ceil((e.dernier + dureeMs() - maintenant) / 60_000) : 0;
}

export function echecConnexion(adresse: string, maintenant = Date.now()): void {
  // Adresses anciennes retirées : la liste ne grandit pas sans fin.
  if (echecs.size > 1000) for (const a of [...echecs.keys()]) actuel(a, maintenant);
  echecs.set(adresse, { nombre: (actuel(adresse, maintenant)?.nombre ?? 0) + 1, dernier: maintenant });
}

export const effacerEchecs = (adresse: string) => void echecs.delete(adresse);
