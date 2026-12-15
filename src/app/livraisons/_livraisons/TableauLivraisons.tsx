"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ConfirmerSuppression } from "@/components/ConfirmerSuppression";
import { supprimerLivraisonAction } from "../actions";
import { useEnQuittant } from "@/components/Neuf";
import { BoutonActions, EntreeModifier, EntreeSupprimer, ICONE, VoileMenu } from "@/components/MenuActions";
import { COLONNES, type Aff, type LigneVue } from "./vue";

const lienModifier = (l: LigneVue) => `/livraisons/${l.id}/modifier`;

export function TableauLivraisons({ lignes, culture, couleur }: { lignes: LigneVue[]; culture: Aff; couleur: string }) {
  const router = useRouter();
  const [menu, setMenu] = useState<string | null>(null);
  useEnQuittant(() => setMenu(null));
  const [detail, setDetail] = useState<LigneVue | null>(null);
  const [aSupprimer, setASupprimer] = useState<LigneVue | null>(null);

  return (
    <div>
      {menu && <VoileMenu fermer={() => setMenu(null)} />}
      <table className="tableau-livraisons">
        <thead>
          <tr>
            {COLONNES.map((c) => (
              <th key={c.libelle} scope="col" className={c.classe || undefined}>{c.libelle}</th>
            ))}
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => {
            const ouvert = menu === l.id;
            return (
              <tr key={l.id}>
                {l.cellules.map((v, i) => {
                  const cls = [COLONNES[i].classe, i === 5 ? "b" : "", v.aVerifier ? "averif" : ""].filter(Boolean).join(" ");
                  return <td key={i} className={cls || undefined}>{v.texte}</td>;
                })}
                <td className="actions">
                  <BoutonActions libelle={`Actions pour le bon ${l.bon.texte}`} ouvert={ouvert} basculer={() => setMenu(ouvert ? null : l.id)} />
                  {ouvert && (
                    <span role="menu" className="menu-actions">
                      <button type="button" role="menuitem" className="mi" onClick={() => { setDetail(l); setMenu(null); }}>
                        <svg {...ICONE}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
                        Voir le détail
                      </button>
                      <EntreeModifier href={lienModifier(l)} />
                      <EntreeSupprimer onClick={() => { setASupprimer(l); setMenu(null); }} />
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {detail && <FenetreDetail ligne={detail} culture={culture} couleur={couleur} fermer={() => setDetail(null)} />}
      {aSupprimer && (
        <ConfirmerSuppression
          question={`Supprimer la livraison du ${aSupprimer.date.texte} (bon n° ${aSupprimer.bon.texte}) ?`}
          supprimer={() => supprimerLivraisonAction(aSupprimer.id)}
          fermer={() => setASupprimer(null)}
          apres={() => { setASupprimer(null); router.refresh(); }}
        />
      )}
    </div>
  );
}

function FenetreDetail({ ligne, culture, couleur, fermer }: { ligne: LigneVue; culture: Aff; couleur: string; fermer: () => void }) {
  const boutonFermer = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    boutonFermer.current?.focus();
    const touche = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [fermer]);

  return (
    <div className="fond-detail">
      <button type="button" tabIndex={-1} aria-label="Fermer le détail" className="voile-detail" onClick={fermer} />
      <div role="dialog" aria-modal="true" aria-labelledby="det-t" className="fenetre-detail" style={{ borderColor: couleur }}>
        <button type="button" ref={boutonFermer} onClick={fermer} aria-label="Fermer" className="croix">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <h2 id="det-t">Livraison du <span className={ligne.date.aVerifier ? "averif" : undefined}>{ligne.date.texte}</span></h2>
        <span className="sous-detail">
          <span className="pastille" style={{ background: couleur }} />
          <span className={culture.aVerifier ? "averif" : undefined}>{culture.texte}</span> · bon n°{" "}
          <span className={ligne.bon.aVerifier ? "averif" : undefined}>{ligne.bon.texte}</span>
        </span>
        <dl>
          {ligne.detail.map((d) => (
            <div key={d.libelle} className="ligne-detail">
              <dt>{d.libelle}</dt>
              <dd className={d.aVerifier ? "averif" : undefined}>{d.texte}</dd>
            </div>
          ))}
        </dl>
        <div className="boutons-detail">
          <button type="button" onClick={fermer} className="bouton-fermer">Fermer</button>
          <Link href={lienModifier(ligne)} className="bouton-modifier">Modifier</Link>
        </div>
      </div>
    </div>
  );
}
