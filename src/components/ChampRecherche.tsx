"use client";
/**
 * Champ « Rechercher » comme un moteur de recherche (écrans Achats et Usages) : pendant la frappe, un menu déroulant
 * propose des libellés ; la liste n'est filtrée que quand on choisit une proposition (clic, ou flèches + Entrée),
 * qu'on appuie sur Entrée ou sur la loupe. Vider le champ ré-affiche tout de suite toute la liste.
 */
import { useId, useState } from "react";
import { classe } from "./affichage";

export function ChampRecherche({
  id,
  placeholder,
  recherche,
  appliquer,
  proposer,
}: {
  id: string;
  placeholder: string;
  /** Recherche appliquée à la liste. */
  recherche: string;
  appliquer: (q: string) => void;
  /** Propositions pour le texte tapé. */
  proposer: (saisie: string) => string[];
}) {
  const [saisie, setSaisie] = useState(recherche);
  const [ouvert, setOuvert] = useState(false);
  const [actif, setActif] = useState(-1);
  const idListe = useId();

  // Recherche changée de l'extérieur (ex. remise à zéro) : la saisie suit.
  const [derniere, setDerniere] = useState(recherche);
  if (derniere !== recherche) {
    setDerniere(recherche);
    setSaisie(recherche);
  }

  const propositions = ouvert ? proposer(saisie) : [];
  const valider = (q: string) => {
    setSaisie(q);
    setOuvert(false);
    setActif(-1);
    appliquer(q.trim());
  };

  return (
    <div className="champ-recherche">
      <label htmlFor={id}>Rechercher</label>
      <div className="recherche-boite">
        <input
          id={id}
          type="search"
          role="combobox"
          autoComplete="off"
          aria-expanded={propositions.length > 0}
          aria-controls={idListe}
          aria-autocomplete="list"
          aria-activedescendant={actif >= 0 && propositions[actif] ? `${idListe}-${actif}` : undefined}
          placeholder={placeholder}
          value={saisie}
          onChange={(e) => {
            setSaisie(e.target.value);
            setOuvert(true);
            setActif(-1);
            if (!e.target.value.trim()) appliquer("");
          }}
          onFocus={() => setOuvert(true)}
          onBlur={() => setOuvert(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && !ouvert) {
              e.preventDefault();
              setOuvert(true);
            } else if (e.key === "ArrowDown" && propositions.length > 0) {
              e.preventDefault();
              setActif((i) => (i + 1) % propositions.length);
            } else if (e.key === "ArrowUp" && propositions.length > 0) {
              e.preventDefault();
              setActif((i) => (i <= 0 ? propositions.length - 1 : i - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              valider(actif >= 0 && propositions[actif] ? propositions[actif] : saisie);
            } else if (e.key === "Escape" && propositions.length > 0) {
              // Ferme le menu sans vider le champ (Chrome vide un champ de recherche sur Échap).
              e.preventDefault();
              setOuvert(false);
              setActif(-1);
            }
          }}
        />
        <button type="button" className="recherche-loupe" aria-label="Chercher" onClick={() => valider(saisie)}>
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
            <line x1="15" y1="15" x2="21" y2="21" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
        {propositions.length > 0 && (
          <ul id={idListe} role="listbox" aria-label="Propositions" className="recherche-menu">
            {propositions.map((p, i) => (
              <li
                key={p}
                id={`${idListe}-${i}`}
                role="option"
                aria-selected={i === actif}
                className={classe("recherche-option", i === actif && "actif")}
                // mousedown : avant le blur du champ, qui fermerait le menu.
                onMouseDown={(e) => {
                  e.preventDefault();
                  valider(p);
                }}
                onMouseEnter={() => setActif(i)}
              >
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
                  <line x1="15" y1="15" x2="21" y2="21" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** « Trier par » à droite de la recherche. */
export function ChampTri<T extends string>({ tri, tris, changer }: { tri: T; tris: readonly { cle: T; libelle: string }[]; changer: (t: T) => void }) {
  return (
    <div className="champ-tri">
      <label htmlFor="tri">Trier par</label>
      <select id="tri" value={tri} onChange={(e) => changer(e.target.value as T)}>
        {tris.map((o) => (
          <option key={o.cle} value={o.cle}>{o.libelle}</option>
        ))}
      </select>
    </div>
  );
}
