"use client";
import Link from "next/link";
/** Pièces du menu « ⋯ » des tableaux (Livraisons, Ventes) : bouton, icônes, entrées inactives. */

export const ICONE = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export function BoutonActions({ libelle, ouvert, basculer }: { libelle: string; ouvert: boolean; basculer: () => void }) {
  return (
    <button type="button" className="dots" aria-label={libelle} aria-haspopup="menu" aria-expanded={ouvert} onClick={basculer}>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.2" /><circle cx="12" cy="12" r="2.2" /><circle cx="19" cy="12" r="2.2" /></svg>
    </button>
  );
}

/** Voile transparent qui ferme le menu ouvert au clic ailleurs. */
export function VoileMenu({ fermer }: { fermer: () => void }) {
  return <button type="button" tabIndex={-1} aria-label="Fermer le menu" className="voile-menu" onClick={fermer} />;
}

// Modifier / Supprimer : affichés comme la maquette ; inactifs tant que le formulaire de l'écran n'existe pas
// (sans `href` / `onClick`).
export function EntreeModifier({ libelle = "Modifier", href }: { libelle?: string; href?: string }) {
  const icone = <svg {...ICONE}><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>;
  if (href)
    return (
      <Link href={href} role="menuitem" className="mi">
        {icone}
        {libelle}
      </Link>
    );
  return (
    <span role="menuitem" className="mi inactif" aria-disabled="true">
      {icone}
      {libelle}
    </span>
  );
}

export function EntreeSupprimer({ onClick }: { onClick?: () => void }) {
  const icone = <svg {...ICONE}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>;
  if (onClick)
    return (
      <button type="button" role="menuitem" className="mi supprimer" onClick={onClick}>
        {icone}
        Supprimer
      </button>
    );
  return (
    <span role="menuitem" className="mi supprimer inactif" aria-disabled="true">
      {icone}
      Supprimer
    </span>
  );
}
