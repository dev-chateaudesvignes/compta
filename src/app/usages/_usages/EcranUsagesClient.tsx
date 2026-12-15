"use client";
/**
 * Partie interactive de l'écran Usages : onglet de sorte, recherche (menu déroulant de libellés proposés), tri, menu ⋯.
 * Le filtrage se fait dans le navigateur (sans relire Airtable ; la recherche s'applique au choix d'une proposition ou à Entrée) ; l'état est recopié
 * dans l'URL (?sorte=…&q=…&tri=…) par `history.replaceState`, pour qu'un lien ou un rechargement le retrouve.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmerSuppression } from "@/components/ConfirmerSuppression";
import { ChampRecherche } from "@/components/ChampRecherche";
import { useEnQuittant } from "@/components/Neuf";
import { BoutonActions, EntreeModifier, EntreeSupprimer, VoileMenu } from "@/components/MenuActions";
import { listerUsages, ongletsUsages, suggestionsRecherche, ONGLET_PAR_DEFAUT, TRIS_USAGES, type EcranUsages, type TriUsages } from "@/lib/calculs/usages";
import { supprimerUsageAction } from "../actions";
import { lignesVue, messageVide, slugOnglet, totalVue, TRI_PAR_DEFAUT, type MontantVue } from "./vue";

const classe = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ") || undefined;

function Montant({ m, gras }: { m: MontantVue; gras?: boolean }) {
  return <td className={classe(gras && "b", m.vide && "mut", m.aVerifier && "averif")}>{m.texte}</td>;
}

export function EcranUsagesClient({
  ecran,
  ongletInitial,
  rechercheInitiale,
  triInitial,
}: {
  ecran: EcranUsages;
  ongletInitial: string;
  rechercheInitiale: string;
  triInitial: TriUsages;
}) {
  const [onglet, setOnglet] = useState(ongletInitial);
  const [recherche, setRecherche] = useState(rechercheInitiale);
  const [tri, setTri] = useState<TriUsages>(triInitial);
  const [menu, setMenu] = useState<string | null>(null);
  useEnQuittant(() => setMenu(null));
  const [aSupprimer, setASupprimer] = useState<{ numero: string; question: string } | null>(null);
  const router = useRouter();

  // Recopie dans l'URL (la campagne et les autres paramètres sont gardés).
  const majUrl = (o: string, q: string, t: TriUsages) => {
    const p = new URLSearchParams(window.location.search);
    const poser = (cle: string, v: string, defaut: string) => (v && v !== defaut ? p.set(cle, v) : p.delete(cle));
    poser("sorte", slugOnglet(o), slugOnglet(ONGLET_PAR_DEFAUT));
    poser("q", q, "");
    poser("tri", t, TRI_PAR_DEFAUT);
    const s = p.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${s ? `?${s}` : ""}`);
  };

  const onglets = ongletsUsages(ecran);
  const liste = listerUsages(ecran, { onglet, recherche, tri });
  const lignes = lignesVue(liste.lignes);
  const lignesOnglet = listerUsages(ecran, { onglet }).lignes;
  const chercher = (q: string) => {
    setRecherche(q);
    majUrl(onglet, q, tri);
  };

  return (
    <>
      {menu && <VoileMenu fermer={() => setMenu(null)} />}
      <div role="group" aria-label="Choisir la sorte d'usage" className="onglets-culture">
        {onglets.map((o) => {
          const on = o.cle === onglet;
          return (
            <button
              key={o.cle}
              type="button"
              className={classe("ctab", on && "on")}
              aria-pressed={on}
              onClick={() => {
                setOnglet(o.cle);
                setMenu(null);
                majUrl(o.cle, recherche, tri);
              }}
            >
              <span className={classe("ctab-nom", o.cle === "à vérifier" && "averif")}>{o.libelle}</span>
              <span className="ctab-sous">{o.sousTitre}</span>
            </button>
          );
        })}
      </div>

      <section aria-labelledby="t-u" className="panneau liste-usages">
        <div className="titre-liste">
          <h2 id="t-u">{liste.titre}</h2>
          <span>{liste.nombre}</span>
        </div>
        <div className="recherche-tri">
          <ChampRecherche
            id="q"
            placeholder="Libellé…"
            recherche={recherche}
            appliquer={chercher}
            proposer={(saisie) => suggestionsRecherche(lignesOnglet, saisie)}
          />
          <div className="champ-tri">
            <label htmlFor="tri">Trier par</label>
            <select
              id="tri"
              value={tri}
              onChange={(e) => {
                const t = e.target.value as TriUsages;
                setTri(t);
                majUrl(onglet, recherche, t);
              }}
            >
              {TRIS_USAGES.map((o) => (
                <option key={o.cle} value={o.cle}>{o.libelle}</option>
              ))}
            </select>
          </div>
        </div>
        {lignes.length === 0 ? (
          <p className="aucune">{messageVide(onglet, recherche)}</p>
        ) : (
          <table className="tableau-usages">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col" className="obs">Libellé</th>
                <th scope="col" className="obs">Origine</th>
                {ecran.cultures.map((c) => (
                  <th key={c.syntheseId} scope="col" className={classe(c.nom === "à vérifier" && "averif")}>
                    <span aria-hidden="true" className="pastille" style={{ background: c.couleur }} />
                    {c.nom}
                  </th>
                ))}
                <th scope="col">Total (€)</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => {
                const ouvert = menu === l.id;
                return (
                  <tr key={l.id}>
                    <td className={classe(l.date.aVerifier && "averif")}>{l.date.texte}</td>
                    <td className={classe("obs", "libelle", l.libelle.aVerifier && "averif")}>{l.libelle.texte}</td>
                    <td className="obs">
                      <span className="pill2" style={{ background: l.sorte.fond, color: l.sorte.couleur }}>{l.sorte.texte}</span>
                      <span className={classe("origine", l.origine.aVerifier && "averif")}>{l.origine.texte}</span>
                    </td>
                    {l.parCulture.map((m, i) => (
                      <Montant key={ecran.cultures[i]?.syntheseId ?? i} m={m} />
                    ))}
                    <Montant m={l.total} gras />
                    <td className="actions">
                      {l.libelleActions && (
                        <>
                          <BoutonActions libelle={l.libelleActions} ouvert={ouvert} basculer={() => setMenu(ouvert ? null : l.id)} />
                          {ouvert && (
                            <span role="menu" className="menu-actions">
                              {l.menu === "achat" ? (
                                <EntreeModifier libelle="Modifier l’achat" href={l.hrefModifier ?? undefined} />
                              ) : (
                                <>
                                  <EntreeModifier href={l.hrefModifier ?? undefined} />
                                  <EntreeSupprimer
                                    onClick={
                                      l.sortieASupprimer
                                        ? () => {
                                            setMenu(null);
                                            setASupprimer({ numero: l.sortieASupprimer!, question: l.questionSuppression });
                                          }
                                        : undefined
                                    }
                                  />
                                </>
                              )}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
              <tr className="total">
                <td colSpan={3}>Total par culture</td>
                {liste.totalParCulture.map((c, i) => {
                  const m = totalVue(c);
                  return <td key={ecran.cultures[i]?.syntheseId ?? i} className={classe(m.aVerifier && "averif")}>{m.texte}</td>;
                })}
                <td className={classe("jaune", totalVue(liste.totalEur).aVerifier && "averif")}>{totalVue(liste.totalEur).texte}</td>
                <td />
              </tr>
            </tbody>
          </table>
        )}
      </section>
      {aSupprimer && (
        <ConfirmerSuppression
          question={aSupprimer.question}
          supprimer={() => supprimerUsageAction(aSupprimer.numero)}
          fermer={() => setASupprimer(null)}
          apres={() => {
            setASupprimer(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
