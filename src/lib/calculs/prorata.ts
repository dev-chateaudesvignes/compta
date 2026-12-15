/**
 * Partage d'un total ENTIER (points de %, centimes, millièmes) au plus fort reste : parties entières, puis les unités qui
 * manquent aux plus grandes décimales (à égalité, la première). Somme exacte, jamais de part de signe contraire.
 * Poids tous à 0 : tout sur le dernier.
 */
export function auPlusFortReste(total: number, poids: readonly number[]): number[] {
  if (!poids.length) return [];
  const somme = poids.reduce((a, x) => a + x, 0);
  if (!(somme > 0)) return poids.map((_, i) => (i === poids.length - 1 ? total : 0));
  const signe = total < 0 ? -1 : 1;
  const t = Math.abs(total);
  const exacts = poids.map((x) => (t * x) / somme);
  const parts = exacts.map((x) => Math.floor(x + 1e-9));
  const ordre = exacts.map((x, i) => ({ i, reste: x - parts[i] })).sort((a, b) => b.reste - a.reste || a.i - b.i);
  const manque = t - parts.reduce((a, x) => a + x, 0);
  for (let k = 0; k < manque; k++) parts[ordre[k % ordre.length].i]++;
  return parts.map((x) => (x === 0 ? 0 : signe * x));
}
