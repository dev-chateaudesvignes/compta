/**
 * Propositions du champ Rechercher (écrans Achats et Usages), comme un moteur de recherche : pendant la frappe, un
 * menu déroulant propose des libellés ; la liste n'est filtrée que quand on choisit une proposition ou qu'on valide.
 * Pur : ni React ni Airtable.
 */

/** Minuscules sans accents, pour la recherche. */
export const normaliser = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Nombre de propositions du menu déroulant (demande de Nardis : les 3 plus utilisées). */
export const NB_PROPOSITIONS = 3;

/**
 * Parmi `textes` (un par ligne de la liste, doublons compris), ceux qui commencent par le texte tapé (début du texte
 * ou d'un mot, sans accents ni majuscules) ; les `n` plus fréquents (à égalité, ordre alphabétique), rendus de A à Z.
 * Rien si la saisie est vide ou déjà égale à un des textes.
 */
export function proposerTextes(
  textes: readonly (string | null | undefined)[],
  saisie: string,
  n = NB_PROPOSITIONS,
): string[] {
  const q = normaliser(saisie.trim());
  if (!q) return [];
  const compte = new Map<string, number>();
  for (const t of textes) {
    const lib = t?.trim();
    if (lib) compte.set(lib, (compte.get(lib) ?? 0) + 1);
  }
  if ([...compte.keys()].some((lib) => normaliser(lib) === q)) return [];
  const alpha = (a: string, b: string) => a.localeCompare(b, "fr");
  return [...compte]
    .filter(([lib]) => {
      const t = normaliser(lib);
      return t.startsWith(q) || t.split(/[^a-z0-9]+/).some((mot) => mot.startsWith(q));
    })
    .sort(([a, na], [b, nb]) => nb - na || alpha(a, b))
    .slice(0, n)
    .map(([lib]) => lib)
    .sort(alpha);
}
