"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { ChoixCampagne as Choix } from "@/lib/donnees/campagnes";

/**
 * Page de la même rubrique dans une autre campagne. « Modifier » porte sur une ligne d'UNE campagne : retour à la liste
 * (S-17) ; « Nouvelle campagne » : retour à la synthèse.
 */
function adresse(chemin: string, slug: string): string {
  if (chemin === "/nouvelle-campagne") return `/?campagne=${slug}`;
  if (!chemin.endsWith("/modifier")) return `${chemin}?campagne=${slug}`;
  const rubrique = `/${chemin.split("/")[1]}`;
  return `${rubrique}?campagne=${slug}${chemin.startsWith("/admin/champs/") ? "&onglet=champs" : ""}`;
}

export function ChoixCampagne({ campagnes, courante }: { campagnes: Choix[]; courante?: string }) {
  const [ouvert, setOuvert] = useState(false);
  const chemin = usePathname();
  const nom = campagnes.find((c) => c.slug === courante)?.nom ?? "—";
  return (
    <div className="choix-campagne">
      {ouvert && <button type="button" tabIndex={-1} aria-label="Fermer le menu" className="voile" onClick={() => setOuvert(false)} />}
      <span id="lab-camp" className="lab-camp">Campagne</span>
      <button type="button" aria-labelledby="lab-camp" aria-haspopup="listbox" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)} className="bouton-campagne">
        {nom}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {ouvert && (
        <div role="listbox" aria-label="Campagnes" className="liste-campagnes">
          {campagnes.map((c) => (
            <Link key={c.slug} role="option" aria-selected={c.slug === courante} href={adresse(chemin, c.slug)} onClick={() => setOuvert(false)} className={c.slug === courante ? "on" : ""}>
              {c.nom}
            </Link>
          ))}
          <Link href="/nouvelle-campagne" onClick={() => setOuvert(false)} className="nouvelle">+ Nouvelle campagne</Link>
        </div>
      )}
    </div>
  );
}
