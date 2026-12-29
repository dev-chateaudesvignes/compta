"use client";
import { useState, type ReactNode } from "react";
import { afficherCellule } from "@/lib/calculs/format";
import type { CompteExploitation, Ligne } from "@/lib/calculs/synthese";

const CLASSE_LIGNE: Record<Ligne["style"], string> = {
  "": "",
  "sous-total": "sub",
  "par-ha": "ha",
  fort: "hl",
  "fort-ha": "hlha",
};
const CLASSE_ETAT = { vide: "mut", "a-verifier": "averif", negatif: "neg", positif: "pos", normal: "" } as const;

export function TableauSynthese({ compte, saisie, ouvrir = [] }: {
  compte: CompteExploitation;
  /** Compte prévisionnel : case à saisir à la place de la valeur ; `culture` null = colonne Total. */
  saisie?: (ligne: Ligne, culture: { id: string; nom: string } | null) => ReactNode;
  /** Blocs à garder dépliés (case en erreur). */
  ouvrir?: readonly string[];
}) {
  const [ouverts, setOuverts] = useState<Record<string, boolean>>({});
  /** Bloc replié : ses totaux, et le Bonus TSA, compté dans le Total mais dans aucune culture (sinon l'écart est inexplicable). */
  const resume = (l: Ligne) => l.style !== "" || (l.cle === "bonusTsa" && (!!saisie || l.total.aVerifier || Math.round(l.total.valeur ?? 0) !== 0));
  const nbCol = compte.cultures.length + 2;

  return (
    <div className="cadre-tableau">
      <table className="synthese">
        <thead>
          <tr>
            <th scope="col" style={{ minWidth: 300 }}><span className="sr-only">Ligne</span></th>
            <th scope="col" className="tcol">Total</th>
            {compte.cultures.map((c) => (
              <th scope="col" key={c.id}>
                <span className="pastille" style={{ background: c.couleur }} />
                {c.nom}
              </th>
            ))}
          </tr>
        </thead>
        {compte.blocs.map((b) => {
          const ouvert = !b.depliant || !!ouverts[b.titre] || ouvrir.includes(b.titre);
          const lignes = ouvert ? b.lignes : b.lignes.filter(resume);
          return (
            <tbody key={b.titre}>
              <tr>
                <td colSpan={nbCol} className="titre-bloc">
                  {b.depliant ? (
                    <button type="button" aria-expanded={ouvert} onClick={() => setOuverts({ ...ouverts, [b.titre]: !ouvert })}>
                      <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: ouvert ? "rotate(90deg)" : "none" }}>
                        <path d="M9 5l8 8-8 8" />
                      </svg>
                      <span>{b.titre}</span>
                    </button>
                  ) : (
                    <span className="fixe">{b.titre}</span>
                  )}
                </td>
              </tr>
              {lignes.map((l) => {
                const tot = afficherCellule(l.total, l.format, l.signe);
                return (
                  <tr key={l.libelle} className={CLASSE_LIGNE[l.style]}>
                    <td>{l.libelle}</td>
                    <td className={`tcol ${CLASSE_ETAT[tot.etat]}`}>{saisie?.(l, null) ?? tot.texte}</td>
                    {l.cultures.map((c, i) => {
                      const a = afficherCellule(c, l.format, l.signe);
                      return <td key={compte.cultures[i].id} className={CLASSE_ETAT[a.etat]}>{saisie?.(l, compte.cultures[i]) ?? a.texte}</td>;
                    })}
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}
