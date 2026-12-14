"use client";
/** Morceaux communs aux formulaires Admin (Parcelle, Champ) : en-tête, bandeau d'erreur, écran de fin, pied. */
import Link from "next/link";
import type { ReactNode } from "react";

export function Entete({ titre, sousTitre, retour }: { titre: string; sousTitre?: string; retour: string }) {
  return (
    <div className="entete-formulaire">
      <div>
        <h1>{titre}</h1>
        {sousTitre && <p className="campagne-formulaire">{sousTitre}</p>}
      </div>
      <Link href={retour} className="annuler">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
        Retour à l&apos;admin
      </Link>
    </div>
  );
}

export function Bandeau({ texte }: { texte: string | null }) {
  if (!texte) return null;
  return (
    <div role="alert" className="bandeau-erreur">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5v.5" /></svg>
      {texte}
    </div>
  );
}

export function Fait({ titre, recap, encore, retour }: { titre: string; recap: { k: string; v: string }[]; encore?: { libelle: string; action: () => void }; retour: string }) {
  return (
    <div className="fait">
      <div className="rond-fait">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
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
      <div className="boutons-fait">
        {encore && (
          <button type="button" className="enregistrer" onClick={encore.action}>
            {encore.libelle}
          </button>
        )}
        <Link href={retour} className="enregistrer secondaire">Retour à l&apos;admin</Link>
      </div>
    </div>
  );
}

export function Pied({ retour, libelle, enCours, enregistrer }: { retour: string; libelle: string; enCours: boolean; enregistrer: () => void }) {
  return (
    <div className="pied-formulaire">
      <Link href={retour} className="annuler">Annuler</Link>
      <button type="button" className="enregistrer" onClick={enregistrer} disabled={enCours} aria-busy={enCours}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
        {enCours ? "Enregistrement…" : libelle}
      </button>
    </div>
  );
}

/** Une case avec son étiquette, son unité et son message d'erreur. */
export function Case({ id, libelle, erreur, facultatif, unite, children }: {
  id: string;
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
      {erreur && <span id={`e-${id}`} role="alert" className="message-erreur">{erreur}</span>}
    </div>
  );
}

/** Attributs d'une saisie selon son erreur. */
export const attrs = (id: string, erreur?: string) => ({
  id,
  className: `saisie${erreur ? " en-erreur" : ""}`,
  "aria-invalid": !!erreur,
  "aria-describedby": erreur ? `e-${id}` : undefined,
});
