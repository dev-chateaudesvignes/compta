"use client";
/**
 * Partie interactive de l'écran Achats : filtre par famille, onglets Factures / Stock, recherche (menu déroulant), tri, menu ⋯.
 * Le filtrage se fait dans le navigateur (sans relire Airtable ; la recherche s'applique au choix d'une proposition ou à Entrée) ; l'état est recopié
 * dans l'URL (?famille=…&vue=stock&q=…&tri=…) par `history.replaceState`, pour qu'un lien ou un rechargement le retrouve.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmerSuppression } from "@/components/ConfirmerSuppression";
import { ChampRecherche } from "@/components/ChampRecherche";
import { useEnQuittant } from "@/components/Neuf";
import { BoutonActions, EntreeModifier, EntreeSupprimer, VoileMenu } from "@/components/MenuActions";
import { supprimerAchatAction } from "../actions";
import { FILTRE_PAR_DEFAUT, FAMILLES_INTRANTS, listerFactures, suggestionsFactures, texteNombreFactures, TRIS, type EcranAchats, type Tri } from "@/lib/calculs/achats";
import {
  filtresVue,
  texteNombreProduits,
  type Onglet,
  ligneVue,
  messageVide,
  slugFiltre,
  TRI_PAR_DEFAUT,
  type Aff,
  type FiltreVue,
  type StockVue,
} from "./vue";

const classe = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ") || undefined;

function Montant({ a }: { a: Aff }) {
  return <b className={classe(a.aVerifier && "averif")}>{a.texte}</b>;
}

function BoutonFiltre({ f, on, choisir, gras }: { f: FiltreVue; on: boolean; choisir: (cle: string) => void; gras?: boolean }) {
  return (
    <button type="button" className={classe("fam", on && "on", f.aVerifier && "averif")} aria-pressed={on} onClick={() => choisir(f.cle)}>
      {gras ? <b>{f.libelle}</b> : <span>{f.libelle}</span>}
      <Montant a={f.total} />
    </button>
  );
}

export function EcranAchatsClient({
  ecran,
  stocks,
  filtreInitial,
  rechercheInitiale,
  triInitial,
  ongletInitial,
}: {
  ecran: EcranAchats;
  stocks: Record<string, StockVue>;
  filtreInitial: string;
  rechercheInitiale: string;
  triInitial: Tri;
  ongletInitial: Onglet;
}) {
  const [filtre, setFiltre] = useState(filtreInitial);
  const [recherche, setRecherche] = useState(rechercheInitiale);
  const [tri, setTri] = useState<Tri>(triInitial);
  const [menu, setMenu] = useState<string | null>(null);
  useEnQuittant(() => setMenu(null));
  const [onglet, setOnglet] = useState<Onglet>(ongletInitial);
  const [aSupprimer, setASupprimer] = useState<{ id: string; question: string } | null>(null);
  const router = useRouter();

  // Recopie dans l'URL (la campagne et les autres paramètres sont gardés).
  const majUrl = (f: string, q: string, t: Tri, o: Onglet = onglet) => {
    const p = new URLSearchParams(window.location.search);
    const poser = (cle: string, v: string, defaut: string) => (v && v !== defaut ? p.set(cle, v) : p.delete(cle));
    poser("famille", slugFiltre(f), slugFiltre(FILTRE_PAR_DEFAUT));
    poser("vue", (FAMILLES_INTRANTS as readonly string[]).includes(f) ? o : "factures", "factures");
    poser("q", q, "");
    poser("tri", t, TRI_PAR_DEFAUT);
    const s = p.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${s ? `?${s}` : ""}`);
  };
  const choisir = (f: string) => {
    setFiltre(f);
    setMenu(null);
    majUrl(f, recherche, tri);
  };

  const filtres = filtresVue(ecran);
  const liste = listerFactures(ecran, { filtre, recherche, tri });
  const avecDont = liste.colonneDont !== null;
  const lignes = liste.lignes.map((l) => ligneVue(l, avecDont));
  const stock = (FAMILLES_INTRANTS as readonly string[]).includes(filtre) ? stocks[filtre] : undefined;
  // Onglet Stock seulement pour une famille d'intrants ; sinon, toujours les factures.
  const vue: Onglet = stock ? onglet : "factures";
  const choisirOnglet = (o: Onglet) => {
    setOnglet(o);
    setMenu(null);
    majUrl(filtre, recherche, tri, o);
  };
  const onglets: [Onglet, string, string][] = stock
    ? [
        ["factures", "Factures", texteNombreFactures(lignes.length)],
        ["stock", "Stock", stock.lignes.length === 0 ? stock.rien : texteNombreProduits(stock.lignes.length)],
      ]
    : [];

  return (
    <div className="achats-corps">
      {menu && <VoileMenu fermer={() => setMenu(null)} />}
      <section aria-label="Filtrer par famille" className="panneau familles">
        <BoutonFiltre f={filtres.tous} on={filtre === filtres.tous.cle} choisir={choisir} gras />
        <h2>Achats d&apos;intrants</h2>
        {filtres.intrants.map((f) => (
          <BoutonFiltre key={f.cle} f={f} on={filtre === f.cle} choisir={choisir} />
        ))}
        <h2>Autres achats</h2>
        {filtres.autres.map((f) => (
          <BoutonFiltre key={f.cle} f={f} on={filtre === f.cle} choisir={choisir} />
        ))}
      </section>

      <div className="achats-droite">
        {onglets.length > 0 && (
          <div role="group" aria-label="Choisir l'affichage" className="onglets-culture onglets-achats">
            {onglets.map(([cle, nom, sous]) => (
              <button key={cle} type="button" className={classe("ctab", vue === cle && "on")} aria-pressed={vue === cle} onClick={() => choisirOnglet(cle)}>
                <span className="ctab-nom">{nom}</span>
                <span className="ctab-sous">{sous}</span>
              </button>
            ))}
          </div>
        )}

        {vue === "factures" && (
          <section aria-labelledby="t-a" className="panneau liste-achats">
            <div className="titre-liste">
              <h2 id="t-a">{liste.titre}</h2>
              <span>{texteNombreFactures(lignes.length)}</span>
            </div>
            {lignes.length === 0 && <p className="aucune">{messageVide(filtre, recherche)}</p>}
            <div className="recherche-tri">
              <ChampRecherche
              id="q"
              placeholder="Libellé, produit…"
              recherche={recherche}
              appliquer={(q) => {
                setRecherche(q);
                majUrl(filtre, q, tri);
              }}
              proposer={(saisie) => suggestionsFactures(listerFactures(ecran, { filtre }).lignes.map((l) => l.facture), saisie)}
            />
            <div className="champ-tri">
                <label htmlFor="tri">Trier par</label>
                <select
                  id="tri"
                  value={tri}
                  onChange={(e) => {
                    const t = e.target.value as Tri;
                    setTri(t);
                    majUrl(filtre, recherche, t);
                  }}
                >
                  {TRIS.map((o) => (
                    <option key={o.cle} value={o.cle}>{o.libelle}</option>
                  ))}
                </select>
              </div>
            </div>
            {lignes.length > 0 && (
              <table className="tableau-achats">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col" className="obs">Facture</th>
                    <th scope="col" className="obs">Contenu</th>
                    {avecDont && <th scope="col">{liste.colonneDont}</th>}
                    <th scope="col">Total facture (€)</th>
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
                          {l.pastilles.map((p) => (
                            <span key={p.texte} className="pill2" style={{ background: p.fond, color: p.couleur }}>{p.texte}</span>
                          ))}
                          {l.contenu && <span className="contenu">{l.contenu}</span>}
                          {l.alertes.map((a) => (
                            <span key={a} className="contenu alerte">{a}</span>
                          ))}
                        </td>
                        {l.dont && <td className={classe(l.dont.aVerifier && "averif")}>{l.dont.texte}</td>}
                        <td className={classe("b", l.total.aVerifier && "averif")}>{l.total.texte}</td>
                        <td className="actions">
                          {l.libelleActions && (
                            <>
                              <BoutonActions libelle={l.libelleActions} ouvert={ouvert} basculer={() => setMenu(ouvert ? null : l.id)} />
                              {ouvert && (
                                <span role="menu" className="menu-actions">
                                  <EntreeModifier href={l.hrefModifier} />
                                  <EntreeSupprimer
                                    onClick={() => {
                                      setMenu(null);
                                      setASupprimer({ id: l.id, question: l.questionSuppression });
                                    }}
                                  />
                                </span>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        )}

        {stock && vue === "stock" && (
          <section aria-labelledby="t-s" className="panneau liste-achats">
            <div className="titre-liste">
              <h2 id="t-s">Stock : {filtre}</h2>
            </div>
            <table className="tableau-achats">
              <thead>
                <tr>
                  <th scope="col">Produit</th>
                  <th scope="col">Date achat</th>
                  <th scope="col">Acheté (€)</th>
                  <th scope="col">{stock.colonne}</th>
                </tr>
              </thead>
              <tbody>
                {stock.lignes.length === 0 ? (
                  <tr>
                    <td className="b">{stock.rien}</td>
                    <td>—</td>
                    <td>—</td>
                    <td className="b">—</td>
                  </tr>
                ) : (
                  stock.lignes.map((p) => (
                    <tr key={p.id}>
                      <td className={classe("b", p.produit.aVerifier && "averif")}>{p.produit.texte}</td>
                      <td className={classe(p.date.aVerifier && "averif")}>{p.date.texte}</td>
                      <td className={classe(p.achete.aVerifier && "averif")}>{p.achete.texte}</td>
                      <td className={classe("b", p.enStock.aVerifier && "averif")}>{p.enStock.texte}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        )}
      </div>
      {aSupprimer && (
        <ConfirmerSuppression
          question={aSupprimer.question}
          supprimer={() => supprimerAchatAction(aSupprimer.id)}
          fermer={() => setASupprimer(null)}
          apres={() => {
            setASupprimer(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
