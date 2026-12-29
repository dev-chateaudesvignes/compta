"use client";
/** Morceaux communs aux formulaires : en-tête, bandeau d'erreur, cases, choix de culture, écran de fin, pied. */
import Link from "next/link";
import type { ReactNode } from "react";
import type { Recap } from "@/lib/formulaires/resultats";

// ---------- Icônes ----------

const TRAIT = { viewBox: "0 0 24 24", fill: "none", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const TRACE_COCHE = <path d="M5 12.5 10 17 19 7" />;

/** Coche blanche d'une case cochée. */
export const Coche = ({ taille }: { taille: number }) => <svg width={taille} height={taille} {...TRAIT} stroke="#FFFFFF" strokeWidth="4">{TRACE_COCHE}</svg>;

/** Flèche d'un bouton qui ouvre une liste. */
export const FlecheBas = () => <svg width="22" height="22" {...TRAIT} stroke="currentColor" strokeWidth="2.8"><path d="M6 9l6 6 6-6" /></svg>;

// ---------- Cadre du formulaire ----------

export function Entete({ titre, sousTitre, retour, texteRetour }: { titre: string; sousTitre?: string; retour: string; texteRetour: string }) {
  return (
    <div className="entete-formulaire">
      <div>
        <h1>{titre}</h1>
        {sousTitre && <p className="campagne-formulaire">{sousTitre}</p>}
      </div>
      <Link href={retour} className="annuler">
        <svg width="22" height="22" {...TRAIT} stroke="currentColor" strokeWidth="2.6"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
        {texteRetour}
      </Link>
    </div>
  );
}

export function Bandeau({ texte }: { texte: string | null }) {
  if (!texte) return null;
  return (
    <div role="alert" className="bandeau-erreur">
      <svg width="28" height="28" {...TRAIT} stroke="currentColor" strokeWidth="2.6"><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5v.5" /></svg>
      {texte}
    </div>
  );
}

/** Écran après l'enregistrement ; `children` : les boutons. */
export function Fait({ titre, recap, children }: { titre: string; recap: Recap; children: ReactNode }) {
  return (
    <div className="fait">
      <div className="rond-fait">
        <svg width="56" height="56" {...TRAIT} stroke="currentColor" strokeWidth="3">{TRACE_COCHE}</svg>
      </div>
      <h2 role="status">{titre}</h2>
      <dl className="recap">
        {recap.map((r) => (
          <div key={r.k}>
            <dt>{r.k}</dt>
            <dd>{r.v}</dd>
          </div>
        ))}
      </dl>
      <div className="boutons-fait">{children}</div>
    </div>
  );
}

type Enregistrer = { libelle: string; enCours: boolean; inactif?: boolean; enregistrer: () => void };

export function BoutonEnregistrer({ libelle, enCours, inactif = false, enregistrer }: Enregistrer) {
  return (
    <button type="button" className="enregistrer" onClick={enregistrer} disabled={enCours || inactif} aria-busy={enCours}>
      <svg width="22" height="22" {...TRAIT} stroke="#FFFFFF" strokeWidth="3.4">{TRACE_COCHE}</svg>
      {enCours ? "Enregistrement…" : libelle}
    </button>
  );
}

export function Pied({ retour, etroit, ...bouton }: Enregistrer & { retour: string; etroit?: boolean }) {
  return (
    <div className={`pied-formulaire${etroit ? " etroit" : ""}`}>
      <Link href={retour} className="annuler">Annuler</Link>
      <BoutonEnregistrer {...bouton} />
    </div>
  );
}

// ---------- Cases ----------

export function MessageErreur({ id, texte }: { id?: string; texte: string | undefined }) {
  return texte ? <span id={id} role="alert" className="message-erreur">{texte}</span> : null;
}

/** Une case avec son étiquette, son unité et son message d'erreur. */
export function Case({ id, idErreur = `e-${id}`, libelle, erreur, facultatif, unite, children }: {
  id: string;
  idErreur?: string;
  libelle: string;
  erreur?: string;
  facultatif?: boolean;
  unite?: string;
  children: ReactNode;
}) {
  return (
    <div className="groupe">
      <label htmlFor={id} className="etiquette">
        {libelle} {facultatif && <span className="facultatif petit">(facultatif)</span>}
      </label>
      <div className="saisie-unite">
        {children}
        {unite && <span className="unite">{unite}</span>}
      </div>
      <MessageErreur id={idErreur} texte={erreur} />
    </div>
  );
}

/** Attributs d'une saisie selon son erreur. */
export const attrs = (id: string, erreur?: string, idErreur = `e-${id}`) => ({
  id,
  className: `saisie${erreur ? " en-erreur" : ""}`,
  "aria-invalid": !!erreur,
  "aria-describedby": erreur ? idErreur : undefined,
});

// ---------- Cultures ----------

type Culture = { nom: string | null; couleur: string };

/** Bouton « une seule culture » (Livraison, Vente). */
export function BoutonCulture({ culture: { nom, couleur }, choisie, desactivee, choisir }: { culture: Culture; choisie: boolean; desactivee?: boolean; choisir: () => void }) {
  return (
    <button
      type="button"
      className="bouton-culture"
      aria-pressed={choisie}
      disabled={desactivee}
      onClick={choisir}
      style={choisie ? { borderColor: couleur, background: `color-mix(in srgb, ${couleur} 16%, white)` } : undefined}
    >
      <span className="pastille-culture" style={{ background: couleur }} />
      {nom}
    </button>
  );
}

/** Une culture de « Usage par culture » (Achat, Usage) : à cocher, puis sa part (proposée en gris) et son montant. */
export function PartCulture({ culture: { nom, couleur }, cochee, basculer, valeur, proposee, unite, montant, changer }: {
  culture: Culture;
  cochee: boolean;
  basculer: () => void;
  valeur: string | undefined;
  proposee: string;
  unite: string;
  montant: string;
  changer: (v: string) => void;
}) {
  return (
    <div className="ligne-usage" style={{ borderColor: cochee ? couleur : "#C9CEC6" }}>
      <button type="button" aria-pressed={cochee} className="coche-culture" onClick={basculer}>
        <span className={`case${cochee ? " on" : ""}`}>{cochee && <Coche taille={18} />}</span>
        <span className="pastille-culture" style={{ background: couleur }} />
        {nom}
      </button>
      {cochee && (
        <>
          <span className="saisie-unite">
            <input type="text" inputMode="decimal" aria-label={`Part ${nom}`} className="saisie part-usage" value={valeur ?? ""} placeholder={proposee} onChange={(e) => changer(e.target.value)} />
            <span className="unite">{unite}</span>
          </span>
          <b className="montant-usage">{montant}</b>
        </>
      )}
    </div>
  );
}
