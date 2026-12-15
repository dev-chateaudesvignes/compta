/** « ?campagne=2026-2027&culture=ble », sans les valeurs absentes ; "" si tout est vide. */
export function parametres(p: Record<string, string | false | undefined>): string {
  const q = Object.entries(p).flatMap(([k, v]) => (v ? [`${k}=${encodeURIComponent(v)}`] : []));
  return q.length ? `?${q.join("&")}` : "";
}
