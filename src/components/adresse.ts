/** Recopie l'état d'un écran dans l'URL sans relire la page ; une valeur vide ou par défaut est retirée, les autres paramètres sont gardés. */
export function recopierDansUrl(valeurs: Record<string, { valeur: string; defaut?: string }>): void {
  const p = new URLSearchParams(window.location.search);
  for (const [cle, { valeur, defaut = "" }] of Object.entries(valeurs)) {
    if (valeur && valeur !== defaut) p.set(cle, valeur);
    else p.delete(cle);
  }
  const s = p.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${s ? `?${s}` : ""}`);
}
