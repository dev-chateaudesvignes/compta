"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmerSuppression } from "@/components/ConfirmerSuppression";
import { supprimerVenteAction } from "../actions";
import { useEnQuittant } from "@/components/Neuf";
import { BoutonActions, EntreeModifier, EntreeSupprimer, VoileMenu } from "@/components/MenuActions";
import { COLONNES, type CelluleVente, type LigneVueVente } from "./vue";

function Cellule({ v, classe, couleur }: { v: CelluleVente; classe: string; couleur: string }) {
  const cls = [classe, v.vide ? "mut" : "", v.aVerifier ? "averif" : ""].filter(Boolean).join(" ");
  return (
    <td className={cls || undefined}>
      {v.barre === null ? (
        v.texte
      ) : (
        <span className="part-vendue">
          <span aria-hidden="true" className="barre-part">
            <span style={{ width: `${v.barre}%`, background: couleur }} />
          </span>
          <b>{v.texte}</b>
        </span>
      )}
    </td>
  );
}

export function TableauVentes({ lignes, couleur }: { lignes: LigneVueVente[]; couleur: string }) {
  const router = useRouter();
  const [menu, setMenu] = useState<string | null>(null);
  useEnQuittant(() => setMenu(null));
  const [aSupprimer, setASupprimer] = useState<LigneVueVente | null>(null);

  return (
    <div>
      {menu && <VoileMenu fermer={() => setMenu(null)} />}
      <table className="tableau-ventes">
        <thead>
          <tr>
            {COLONNES.map((c) => (
              <th key={c.libelle} scope="col" className={c.classe === "obs" ? "obs" : undefined}>{c.libelle}</th>
            ))}
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => {
            const ouvert = menu === l.id;
            return (
              <tr key={l.id}>
                {l.cellules.map((v, i) => (
                  <Cellule key={i} v={v} classe={COLONNES[i].classe} couleur={couleur} />
                ))}
                <td className="actions">
                  <BoutonActions libelle={l.libelleActions} ouvert={ouvert} basculer={() => setMenu(ouvert ? null : l.id)} />
                  {ouvert && (
                    <span role="menu" className="menu-actions">
                      <EntreeModifier libelle={l.libelleModifier} href={l.hrefModifier ?? undefined} />
                      {l.supprimable && <EntreeSupprimer onClick={() => { setASupprimer(l); setMenu(null); }} />}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {aSupprimer && (
        <ConfirmerSuppression
          question={aSupprimer.questionSuppression}
          supprimer={() => supprimerVenteAction(aSupprimer.id)}
          fermer={() => setASupprimer(null)}
          apres={() => { setASupprimer(null); router.refresh(); }}
        />
      )}
    </div>
  );
}
