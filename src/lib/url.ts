/** Valeur brute d'un paramètre d'adresse ; répété (tableau) = ignoré. */
export type Parametre = string | string[] | undefined;
export const un = (v: Parametre) => (typeof v === "string" ? v : undefined);

/** « ?campagne=2026-2027&culture=ble », sans les valeurs absentes ; "" si tout est vide. */
export function parametres(p: Record<string, string | false | undefined>): string {
  const q = Object.entries(p).flatMap(([k, v]) => (v ? [`${k}=${encodeURIComponent(v)}`] : []));
  return q.length ? `?${q.join("&")}` : "";
}
