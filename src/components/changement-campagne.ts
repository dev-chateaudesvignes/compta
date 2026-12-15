"use client";
import { useState } from "react";

/**
 * Formulaire ouvert, puis autre campagne choisie (menu, ou question sur la date) : la saisie reste à l'écran, mais les
 * lignes Synthèse, donc les cultures proposées, ne sont plus les mêmes. `reprendre` reçoit l'état d'avant pour traduire la
 * saisie (par nom de culture, de produit).
 */
export function useChangementDeCampagne<T>(slug: string, donnees: T, reprendre: (avant: T) => void) {
  const [vu, setVu] = useState({ slug, donnees });
  if (vu.slug === slug) return;
  setVu({ slug, donnees });
  reprendre(vu.donnees);
}

type Culture = { syntheseId: string; nom: string | null };

/** Ligne Synthèse de la même culture dans la nouvelle campagne. */
export const memeCulture = (avant: readonly Culture[], apres: readonly Culture[]) => (id: string) => {
  const nom = avant.find((c) => c.syntheseId === id)?.nom;
  return nom ? apres.find((c) => c.nom === nom)?.syntheseId : undefined;
};

/** Parts tapées par culture : reprises si toutes les cultures existent encore, sinon à recalculer. */
export function reprendreParts(parts: Readonly<Record<string, string>>, trouver: (id: string) => string | undefined): Record<string, string> {
  const paires = Object.entries(parts).map(([id, v]) => [trouver(id), v] as const);
  return paires.every(([id]) => id) ? Object.fromEntries(paires as [string, string][]) : {};
}
