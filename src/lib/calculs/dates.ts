/**
 * Dates des saisies et campagnes (TypeScript pur). Décisions du 15/12/2026 « Campagne préremplie » et « Contrôles de
 * saisie tranchés » :
 * - `dateValide(iso)` : date qui existe vraiment (« 2026-02-31 » refusée) ;
 * - `campagneDeLaDate(campagnes, iso)` : campagne qui contient la date (01/07 → 30/06) ;
 * - `dateDansUneCampagne(campagnes, iso)` : seules ces dates sont acceptées dans les saisies ;
 * - `campagneLogique(campagnes, saisie, iso)` : campagne préremplie quand l'utilisateur n'en a pas choisi.
 */
export type CampagneDatee = { nom?: string; dateDeDebut?: string; dateDeFin?: string; anneeDeRecolte?: number };

export const MESSAGE_DATE_HORS_CAMPAGNES = "Cette date n'est dans aucune campagne.";

export function dateValide(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** Dates de la campagne ; vides dans la base (modifiée à la main) : celles de l'année de récolte. */
function bornes(c: CampagneDatee): [string, string] | null {
  const a = c.anneeDeRecolte;
  const debut = c.dateDeDebut ?? (a ? `${a - 1}-07-01` : undefined);
  const fin = c.dateDeFin ?? (a ? `${a}-06-30` : undefined);
  return debut && fin ? [debut, fin] : null;
}

export function campagneDeLaDate<C extends CampagneDatee>(campagnes: readonly C[], iso: string): C | undefined {
  return campagnes.find((c) => {
    const b = bornes(c);
    return b !== null && b[0] <= iso && iso <= b[1];
  });
}

export const dateDansUneCampagne = (campagnes: readonly CampagneDatee[], iso: string) => campagneDeLaDate(campagnes, iso) !== undefined;

export type SaisieDatee = "achat" | "usage" | "livraison" | "vente";

/**
 * Année de récolte logique à une date. Achats, usages : la campagne de la date. Livraisons : l'année de la date (le maïs
 * livré en octobre 2026 est la récolte 2026). Ventes et aides PAC : la dernière récolte, soit l'année de la date à partir
 * de mai, l'année d'avant de janvier à avril.
 */
export function recolteLogique(saisie: SaisieDatee, iso: string): number {
  const [annee, mois] = iso.split("-").map(Number);
  if (saisie === "livraison") return annee;
  if (saisie === "vente") return mois >= 5 ? annee : annee - 1;
  return mois >= 7 ? annee + 1 : annee;
}

export function campagneLogique<C extends CampagneDatee>(campagnes: readonly C[], saisie: SaisieDatee, iso: string): C | undefined {
  const recolte = recolteLogique(saisie, iso);
  return campagnes.find((c) => c.anneeDeRecolte === recolte);
}
