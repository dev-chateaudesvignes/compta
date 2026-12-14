"use client";
/**
 * Partie interactive de l'écran Admin (maquette Admin.dc.html) : onglets, lieu-dit, menus ⋯, détail du contrôle des
 * surfaces. Lecture seule : tout ce qui crée, modifie, retire ou supprime est visible mais inactif.
 * Onglet et lieu-dit sont recopiés dans l'URL (?onglet=…&lieu=…) par `history.replaceState`.
 */
import { useState } from "react";
import { BoutonActions, EntreeModifier, EntreeSupprimer, VoileMenu } from "@/components/MenuActions";
import { ONGLET_PAR_DEFAUT, ONGLETS_ADMIN, type AffA, type OngletAdmin, type SuppressionVue, type VueAdmin } from "./vue";

const classe = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ") || undefined;
const etat = (a: AffA) => classe(a.vide && "mut", a.aVerifier && "averif");

function Menu({ id, libelle, suppression, menu, setMenu }: {
  id: string;
  libelle: string;
  suppression: SuppressionVue;
  menu: string | null;
  setMenu: (m: string | null) => void;
}) {
  const ouvert = menu === id;
  return (
    <td className="actions">
      <BoutonActions libelle={libelle} ouvert={ouvert} basculer={() => setMenu(ouvert ? null : id)} />
      {ouvert && (
        <span role="menu" className="menu-actions">
          <EntreeModifier />
          {suppression.possible ? (
            <EntreeSupprimer />
          ) : (
            <span role="menuitem" aria-disabled="true" className="mi bloque">
              <span>Supprimer</span>
              <span className="raison">{suppression.raison}</span>
            </span>
          )}
        </span>
      )}
    </td>
  );
}

export function EcranAdminClient({ vue, ongletInitial, lieuInitial }: { vue: VueAdmin; ongletInitial: OngletAdmin; lieuInitial: string }) {
  const [onglet, setOnglet] = useState<OngletAdmin>(ongletInitial);
  const [lieu, setLieu] = useState(lieuInitial);
  const [menu, setMenu] = useState<string | null>(null);
  const [controle, setControle] = useState(false);

  const majUrl = (o: OngletAdmin, l: string) => {
    const p = new URLSearchParams(window.location.search);
    if (o !== ONGLET_PAR_DEFAUT) p.set("onglet", o);
    else p.delete("onglet");
    if (o === "parcellaire" && l !== vue.parcellaire.lieuDitParDefaut) p.set("lieu", l);
    else p.delete("lieu");
    const s = p.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${s ? `?${s}` : ""}`);
  };

  const fermer = () => {
    setMenu(null);
    setControle(false);
  };
  const ld = vue.parcellaire.lieuxDits.find((l) => l.slug === lieu);
  const k = vue.assolement.controle;

  return (
    <div className="admin-cadre">
      {(menu || controle) && <VoileMenu fermer={fermer} />}
      <div className="admin-entete">
        <h1>Admin</h1>
        <div role="tablist" aria-label="Rubriques" className="admin-onglets">
          {ONGLETS_ADMIN.map((o) => {
            const on = o.cle === onglet;
            return (
              <button
                key={o.cle}
                type="button"
                role="tab"
                id={`tab-${o.cle}`}
                aria-selected={on}
                aria-controls="panneau-admin"
                className={classe("atab", on && "on")}
                onClick={() => {
                  setOnglet(o.cle);
                  fermer();
                  majUrl(o.cle, lieu);
                }}
              >
                {o.libelle}
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel" id="panneau-admin" aria-labelledby={`tab-${onglet}`} className="admin-panneau">
        {onglet === "parcellaire" && (
          <>
            <div className="admin-titre">
              <div>
                <h2>Parcellaire</h2>
                <p>{vue.parcellaire.sousTitre}</p>
              </div>
              <span className="btn2 inactif" aria-disabled="true">+ Nouvelle parcelle</span>
            </div>
            <div className="admin-corps">
              <div role="group" aria-label="Choisir le lieu-dit" className="lieux-dits">
                {vue.parcellaire.lieuxDits.map((l) => {
                  const on = l.slug === lieu;
                  return (
                    <button
                      key={l.slug}
                      type="button"
                      className={classe("ld", on && "on", l.nom.aVerifier && "averif")}
                      aria-pressed={on}
                      onClick={() => {
                        setLieu(l.slug);
                        fermer();
                        majUrl(onglet, l.slug);
                      }}
                    >
                      {l.nom.texte}
                    </button>
                  );
                })}
              </div>
              <div className="admin-droite">
                {ld ? (
                  <>
                    <h3 className={classe(ld.nom.aVerifier && "averif")}>{ld.nom.texte}</h3>
                    <table className="tableau-admin">
                      <thead>
                        <tr>
                          <th scope="col">Section</th>
                          <th scope="col" className="obs">Commune</th>
                          <th scope="col">Surface PAC (ha)</th>
                          <th scope="col">Surface cadastre (ha)</th>
                          <th scope="col" className="obs">Propriétaire</th>
                          <th scope="col">Fin de bail</th>
                          <th scope="col" className="obs">Champ</th>
                          <th scope="col"><span className="sr-only">Actions</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {ld.parcelles.map((p) => (
                          <tr key={p.id}>
                            <td className={classe("b", etat(p.section))}>{p.section.texte}</td>
                            <td className={classe("obs", etat(p.commune))}>{p.commune.texte}</td>
                            <td className={classe("b", etat(p.pac))}>{p.pac.texte}</td>
                            <td className={etat(p.cadastre)}>{p.cadastre.texte}</td>
                            <td className={classe("obs", etat(p.proprietaire))}>{p.proprietaire.texte}</td>
                            <td className={etat(p.bail)}>{p.bail.texte}</td>
                            <td className="obs">{p.champs}</td>
                            <Menu id={p.id} libelle={p.libelleActions} suppression={p.suppression} menu={menu} setMenu={setMenu} />
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <p className="aucune">Aucune parcelle.</p>
                )}
              </div>
            </div>
          </>
        )}

        {onglet === "champs" && (
          <>
            <div className="admin-titre">
              <h2>Champs</h2>
              <span className="btn2 inactif" aria-disabled="true">+ Nouveau champ</span>
            </div>
            <table className="tableau-admin">
              <thead>
                <tr>
                  <th scope="col">Champ</th>
                  <th scope="col" className="obs">Parcelles</th>
                  <th scope="col">Surface PAC (ha)</th>
                  <th scope="col" className="obs">Campagnes</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {vue.champs.lignes.map((c) => (
                  <tr key={c.id}>
                    <td className={classe("b", etat(c.nom))}>{c.nom.texte}</td>
                    <td className="obs">
                      {c.parcelles.length === 0 && <span className="mut">—</span>}
                      {c.parcelles.map((x, i) => (
                        <span key={i} className={classe("pill2", "parcelle", x.aVerifier && "averif")}>{x.texte}</span>
                      ))}
                    </td>
                    <td className={classe("b", etat(c.pac))}>{c.pac.texte}</td>
                    <td className="obs">
                      {c.campagnes.map((x) => (
                        <span key={x} className="pill2 campagne">{x}</span>
                      ))}
                    </td>
                    <Menu id={c.id} libelle={c.libelleActions} suppression={c.suppression} menu={menu} setMenu={setMenu} />
                  </tr>
                ))}
                <tr className="total">
                  <td colSpan={2}>Total des champs de la campagne</td>
                  <td className={classe(vue.champs.total.aVerifier && "averif")}>{vue.champs.total.texte}</td>
                  <td colSpan={2} />
                </tr>
              </tbody>
            </table>
          </>
        )}

        {onglet === "assolement" && (
          <>
            <div className="admin-titre">
              <h2>{vue.assolement.titre}</h2>
              <div className="controle-surfaces">
                <button
                  type="button"
                  aria-expanded={controle}
                  className={classe("bouton-controle", k.ok ? "ok" : "ko")}
                  onClick={() => {
                    setMenu(null);
                    setControle(!controle);
                  }}
                >
                  {k.libelle}
                </button>
                {controle && (
                  <div className={classe("detail-controle", k.ok ? "ok" : "ko")}>
                    <button type="button" aria-label="Fermer le détail du contrôle" className="croix" onClick={() => setControle(false)}>
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                    </button>
                    <span>Total de l&apos;assolement : <b>{k.totalAssolement} ha</b></span>
                    <span>Total des champs déclarés : <b>{k.totalChamps} ha</b></span>
                    <b className="message">{k.message}</b>
                    {k.champsAVerifier.length > 0 && (
                      <>
                        <b className="titre-erreurs">Champs à vérifier :</b>
                        {k.champsAVerifier.map((e) => (
                          <span key={e}>{e}</span>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div>
              <table className="tableau-admin">
                <thead>
                  <tr>
                    <th scope="col">Champ</th>
                    <th scope="col" className="obs">Culture</th>
                    <th scope="col">Surface (ha)</th>
                    <th scope="col"><span className="sr-only">Retirer</span></th>
                  </tr>
                </thead>
                <tbody>
                  {vue.assolement.lignes.map((a) => (
                    <tr key={a.id} className={classe(a.erreur && "erreur")}>
                      <td>
                        <span className={classe("valeur-lecture", etat(a.champ))}>{a.champ.texte}</span>
                        {a.messages.map((m) => (
                          <span key={m} className="message-ligne">{m}</span>
                        ))}
                      </td>
                      <td className="obs">
                        <span className="culture-ligne">
                          <span aria-hidden="true" className="pastille" style={{ background: a.couleur }} />
                          <span className={classe("valeur-lecture", etat(a.culture))}>{a.culture.texte}</span>
                        </span>
                      </td>
                      <td className={classe("b", etat(a.surface))}>{a.surface.texte}</td>
                      <td className="retirer">
                        <span className="bouton-retirer inactif" aria-disabled="true" title={a.raisonRetrait ?? undefined}>Retirer</span>
                      </td>
                    </tr>
                  ))}
                  <tr className="total">
                    <td colSpan={2}>Total de l&apos;assolement</td>
                    <td className={classe(vue.assolement.total.aVerifier && "averif")}>{vue.assolement.total.texte}</td>
                    <td />
                  </tr>
                </tbody>
              </table>
              <span className="btn2 ajouter-ligne inactif" aria-disabled="true">+ Ajouter une ligne</span>
            </div>
          </>
        )}

        {onglet === "cultures" && (
          <div className="admin-corps">
            <div className="cultures-liste">
              <h2>
                Cultures <span className="sous-titre">{vue.cultures.sousTitre}</span>
              </h2>
              <table className="tableau-admin">
                <thead>
                  <tr>
                    <th scope="col">Culture</th>
                    <th scope="col" className="obs">Dans l&apos;assolement</th>
                    <th scope="col" className="obs">Champs de la livraison</th>
                    <th scope="col"><span className="sr-only">Modifier</span></th>
                  </tr>
                </thead>
                <tbody>
                  {vue.cultures.lignes.map((c) => (
                    <tr key={c.id}>
                      <td className={classe("b", "nom-culture", etat(c.nom))}>
                        <span aria-hidden="true" className="pastille" style={{ background: c.couleur }} />
                        {c.nom.texte}
                      </td>
                      <td className="obs">
                        <span role="group" aria-label={`Dans l'assolement : ${c.nom.texte}`} className="choix-affichee">
                          <span role="button" aria-disabled="true" aria-pressed={c.affichee} className={classe("tg", "inactif", c.affichee && "on")}>Affichée</span>
                          <span role="button" aria-disabled="true" aria-pressed={!c.affichee} className={classe("tg", "inactif", !c.affichee && "on")}>Masquée</span>
                        </span>
                      </td>
                      <td className="obs livraison">{c.texteLivraison}</td>
                      <td className="modifier">
                        {c.modifiable && (
                          <span role="button" aria-disabled="true" aria-label={`Modifier les champs de la livraison : ${c.nom.texte}`} className="tg inactif">Modifier</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="nouvelle-culture">
              <h2>Nouvelle culture</h2>
              <div className="champ-nc">
                <label htmlFor="nc">Nom</label>
                <input id="nc" type="text" placeholder="ex. Pois" readOnly aria-disabled="true" className="inactif" />
              </div>
              <div className="champ-nc">
                <span id="lab-co">Couleur</span>
                <div role="group" aria-labelledby="lab-co" className="couleurs">
                  {vue.cultures.palette.map((c, i) => {
                    const on = c === vue.cultures.couleurProposee;
                    return (
                      <span key={c} role="button" aria-disabled="true" aria-pressed={on} aria-label={`Couleur ${i + 1}`} className={classe("sw2", "inactif", on && "on")}>
                        <span style={{ background: c }} />
                      </span>
                    );
                  })}
                </div>
              </div>
              <div className="champ-nc">
                <span id="lab-lv">Champs de la livraison</span>
                <div role="group" aria-labelledby="lab-lv" className="mesures">
                  {vue.cultures.mesures.map((m) => (
                    <span key={m} role="button" aria-disabled="true" aria-pressed={false} className="ck inactif">
                      <span className="bx" />
                      {m}
                    </span>
                  ))}
                </div>
              </div>
              <span className="bouton-ajouter inactif" aria-disabled="true">Ajouter la culture</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
