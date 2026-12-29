"use client";
/** Historique : un graphique par grand chiffre (Total ou une culture), et le tableau des mêmes valeurs. */
import { useState } from "react";
import { afficherCellule, nombreFr } from "@/lib/calculs/format";
import { graduations, INDICATEURS, TOTAL, type Historique } from "@/lib/calculs/historique";
import type { Cellule } from "@/lib/calculs/cellule";

const L = 640;
const H = 266;
const MARGE = { gauche: 66, droite: 6, haut: 14, bas: 46 };

const montant = (c: Cellule) => {
  const { texte } = afficherCellule(c, "eur");
  return c.aVerifier || texte === "—" ? texte : `${texte} €`;
};

export function EcranHistorique({ historique: { campagnes, series } }: { historique: Historique }) {
  const [choix, setChoix] = useState(TOTAL);
  const [survol, setSurvol] = useState<number | null>(null);
  const serie = series.find((s) => s.id === choix) ?? series[0];
  if (campagnes.length === 0) return <p className="aucune">Aucune campagne avec un chiffre d&apos;affaires.</p>;
  const lue = survol ?? campagnes.length - 1;

  return (
    <>
      <div role="group" aria-label="Total ou culture" className="choix-historique">
        {series.map((s) => (
          <button key={s.id} type="button" className={`bouton-culture${s.id === serie.id ? " on" : ""}`} aria-pressed={s.id === serie.id} onClick={() => setChoix(s.id)}>
            {s.couleur && <span className="pastille-culture" style={{ background: s.couleur }} />}
            {s.nom}
          </button>
        ))}
      </div>

      <div className="graphiques" onPointerLeave={() => setSurvol(null)}>
        {INDICATEURS.map((i) => (
          <Graphique key={i.cle} titre={i.libelle} serie={serie.nom} campagnes={campagnes} valeurs={serie.valeurs[i.cle]} lue={lue} lire={setSurvol} />
        ))}
      </div>

      <div className="cadre-historique">
        <table className="tableau-historique">
          <caption className="sr-only">Historique – {serie.nom}</caption>
          <thead>
            <tr>
              <th scope="col">Campagne</th>
              {INDICATEURS.map((i) => <th scope="col" key={i.cle}>{i.libelle}</th>)}
            </tr>
          </thead>
          <tbody>
            {campagnes.map((nom, n) => ({ nom, n })).reverse().map(({ nom, n }) => (
              <tr key={nom}>
                <td>{nom}</td>
                {INDICATEURS.map((i) => {
                  const c = serie.valeurs[i.cle][n];
                  return <td key={i.cle} className={c.aVerifier ? "averif" : (c.valeur ?? 0) < 0 ? "neg" : undefined}>{afficherCellule(c, "eur").texte}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Graphique({ titre, serie, campagnes, valeurs, lue, lire }: {
  titre: string;
  serie: string;
  campagnes: string[];
  valeurs: Cellule[];
  /** Campagne dont la valeur est écrite en haut : celle survolée, sinon la dernière. */
  lue: number;
  lire: (n: number) => void;
}) {
  const traits = graduations(valeurs.map((v) => v.valeur ?? 0));
  const [bas, haut] = [traits[0], traits.at(-1)! || 1];
  const y = (v: number) => MARGE.haut + ((haut - v) / (haut - bas)) * (H - MARGE.haut - MARGE.bas);
  const pas = (L - MARGE.gauche - MARGE.droite) / campagnes.length;
  const barre = Math.min(24, pas * 0.6);

  return (
    <figure className="graphique">
      <figcaption>
        <h2>{titre}</h2>
        <span className="lecture">
          {campagnes[lue]} : <b>{montant(valeurs[lue])}</b>
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`${titre} par campagne – ${serie}`}>
        {campagnes.map((nom, n) => (
          <rect key={nom} className={`bande${n === lue ? " on" : ""}`} x={MARGE.gauche + n * pas} y={0} width={pas} height={H} />
        ))}
        {traits.map((t) => (
          <g key={t}>
            <line className={t === 0 ? "zero" : "grille"} x1={MARGE.gauche} x2={L - MARGE.droite} y1={y(t)} y2={y(t)} />
            <text x={MARGE.gauche - 8} y={y(t) + 5} textAnchor="end">{nombreFr(t, 0)}</text>
          </g>
        ))}
        {campagnes.map((nom, n) => {
          const v = valeurs[n].valeur ?? 0;
          const x = MARGE.gauche + n * pas + (pas - barre) / 2;
          const h = Math.abs(y(v) - y(0));
          const r = Math.min(4, h);
          const s = v < 0 ? 1 : -1; // bout arrondi du côté de la valeur
          return (
            <g key={nom}>
              {h > 0 && (
                <path
                  className={v < 0 ? "negatif" : "positif"}
                  d={`M${x} ${y(0)}V${y(v) - s * r}Q${x} ${y(v)} ${x + r} ${y(v)}H${x + barre - r}Q${x + barre} ${y(v)} ${x + barre} ${y(v) - s * r}V${y(0)}Z`}
                />
              )}
              <text className={n === lue ? "on" : undefined} textAnchor="middle">
                {nom.split("/").map((annee, l) => (
                  <tspan key={l} x={MARGE.gauche + (n + 0.5) * pas} y={H - 25 + l * 17}>{annee.trim()}</tspan>
                ))}
              </text>
              <rect className="cible" fill="transparent" x={MARGE.gauche + n * pas} y={0} width={pas} height={H} onPointerEnter={() => lire(n)} onPointerDown={() => lire(n)} />
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
