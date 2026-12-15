"use client";
/**
 * Partie interactive de l'écran Admin (maquette Admin.dc.html) : onglets, lieu-dit, menus ⋯ (Modifier, Supprimer),
 * assolement éditable (enregistré d'un coup par « Enregistrer l'assolement »), cultures (Affichée / Masquée, champs
 * de la livraison, nouvelle culture). Les écritures passent par les server actions (../actions.ts).
 * Onglet et lieu-dit sont recopiés dans l'URL (?onglet=…&lieu=…) par `history.replaceState`.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { appeler } from "@/components/envoi";
import { useEnQuittant } from "@/components/Neuf";
import { ConfirmerSuppression } from "@/components/ConfirmerSuppression";
import { BoutonActions, EntreeModifier, EntreeSupprimer, VoileMenu } from "@/components/MenuActions";
import { controleSurfaces, lireNombreFr } from "@/lib/calculs/admin";
import {
  creerCultureAction,
  enregistrerAssolementAction,
  modifierCultureAction,
  supprimerChampAction,
  supprimerParcelleAction,
  type ResultatAssolementAction,
  type ResultatCulture,
  type ResultatSimple,
} from "../actions";
import { ONGLET_PAR_DEFAUT, ONGLETS_ADMIN, type AffA, type OngletAdmin, type SuppressionVue, type VueAdmin } from "./vue";

const classe = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ") || undefined;
const etat = (a: AffA) => classe(a.vide && "mut", a.aVerifier && "averif");
const texteHa = (x: number | null) => (x === null ? "à vérifier" : x.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

type ASupprimer = { question: string; supprimer: () => Promise<ResultatSimple> };

function Menu({ id, libelle, suppression, menu, setMenu, hrefModifier, demanderSuppression }: {
  id: string;
  libelle: string;
  suppression: SuppressionVue;
  menu: string | null;
  setMenu: (m: string | null) => void;
  hrefModifier: string;
  demanderSuppression: () => void;
}) {
  const ouvert = menu === id;
  return (
    <td className="actions">
      <BoutonActions libelle={libelle} ouvert={ouvert} basculer={() => setMenu(ouvert ? null : id)} />
      {ouvert && (
        <span role="menu" className="menu-actions">
          <EntreeModifier href={hrefModifier} />
          {suppression.possible ? (
            <EntreeSupprimer
              onClick={() => {
                setMenu(null);
                demanderSuppression();
              }}
            />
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

type LigneEditee = { cle: number; id: string | null; champId: string | null; cultureId: string | null; surface: string; raisonRetrait: string | null };

export function EcranAdminClient({ vue, ongletInitial, lieuInitial, campagneSlug }: {
  vue: VueAdmin;
  ongletInitial: OngletAdmin;
  lieuInitial: string;
  campagneSlug?: string;
}) {
  const router = useRouter();
  const [onglet, setOnglet] = useState<OngletAdmin>(ongletInitial);
  const [lieu, setLieu] = useState(lieuInitial);
  const [menu, setMenu] = useState<string | null>(null);
  useEnQuittant(() => setMenu(null));
  const [controle, setControle] = useState(false);
  const [aSupprimer, setASupprimer] = useState<ASupprimer | null>(null);
  const [enCours, demarrer] = useTransition();
  const q = campagneSlug ? `?campagne=${campagneSlug}` : "";

  // ---------- Assolement éditable ----------
  const depart = (): LigneEditee[] =>
    vue.assolement.lignes.map((a, i) => ({ cle: i, id: a.id, champId: a.champId, cultureId: a.cultureId, surface: a.surfaceSaisie, raisonRetrait: a.raisonRetrait }));
  const [lignes, setLignes] = useState<LigneEditee[]>(depart);
  // Lignes de la base que cet écran montre : le serveur n'en supprime pas d'autres (S-15, C-04).
  const idsEnBase = () => vue.assolement.lignes.map((a) => a.id);
  const [affichees, setAffichees] = useState<string[]>(idsEnBase);
  const [prochaine, setProchaine] = useState(vue.assolement.lignes.length);
  const [modifie, setModifie] = useState(false);
  const [aRetirer, setARetirer] = useState<number | null>(null);
  const [erreursAssol, setErreursAssol] = useState<string[][]>([]);
  const [bandeauAssol, setBandeauAssol] = useState<string | null>(null);
  // Page rafraîchie : les lignes repartent de la base, sauf si elles ont été modifiées sans être enregistrées.
  const [source, setSource] = useState(vue.assolement.lignes);
  if (source !== vue.assolement.lignes) {
    setSource(vue.assolement.lignes);
    if (!modifie) {
      setLignes(depart());
      setAffichees(idsEnBase());
      setProchaine(vue.assolement.lignes.length);
    }
  }
  const majLigne = (cle: number, o: Partial<LigneEditee>) => {
    setLignes((ls) => ls.map((l) => (l.cle === cle ? { ...l, ...o } : l)));
    setModifie(true);
  };
  const ctrl = controleSurfaces(
    vue.assolement.champsDeLaCampagne,
    lignes.map((l) => ({ champId: l.champId, cultureId: l.cultureId, surfaceHa: lireNombreFr(l.surface) })),
    new Set(vue.assolement.optionsCulture.map((o) => o.valeur)),
  );
  const totalAssol = ctrl.totalAssolementHa.valeur;
  const champsVue = new Map(vue.assolement.champsDeLaCampagne.map((c) => [c.id, c]));

  function enregistrerAssolement() {
    if (enCours || !campagneSlug) return;
    demarrer(async () => {
      const r = await appeler<ResultatAssolementAction>(
        () =>
          enregistrerAssolementAction({
            campagne: campagneSlug,
            lignes: lignes.map((l) => ({ id: l.id, champId: l.champId, cultureId: l.cultureId, surface: l.surface })),
            affichees,
          }),
        (message) => ({ ok: false, erreurs: [], bandeau: message }),
      );
      if (r.ok) {
        // Sans attendre le rafraîchissement : les lignes ajoutées sont en base et peuvent être modifiées ou retirées.
        const idDe = new Map(lignes.map((l, i) => [l.cle, r.ids[i]]));
        setLignes((ls) => ls.map((l) => ({ ...l, id: idDe.get(l.cle) ?? l.id })));
        setAffichees(r.ids);
        setErreursAssol([]);
        setBandeauAssol(null);
        setModifie(false);
        router.refresh();
      } else {
        setErreursAssol(r.erreurs);
        setBandeauAssol(r.bandeau);
      }
    });
  }

  // ---------- Cultures ----------
  const [mesuresEditees, setMesuresEditees] = useState<{ id: string; mesures: string[] } | null>(null);
  const [nc, setNc] = useState({ nom: "", couleur: vue.cultures.couleurProposee, mesures: [] as string[] });
  const [erreurNc, setErreurNc] = useState<string | null>(null);
  const [messageCultures, setMessageCultures] = useState<string | null>(null);
  const action = (f: () => Promise<ResultatSimple>, apres?: () => void) =>
    demarrer(async () => {
      const r = await appeler<ResultatSimple>(f, (message) => ({ ok: false, message }));
      if (r.ok) {
        setMessageCultures(null);
        apres?.();
        router.refresh();
      } else setMessageCultures(r.message);
    });
  const basculer = (liste: string[], m: string) => (liste.includes(m) ? liste.filter((x) => x !== m) : [...liste, m]);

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
              <Link
                href={`/admin/parcelles/nouvelle${q}${ld && !ld.nom.aVerifier ? `${q ? "&" : "?"}lieu=${encodeURIComponent(ld.nom.texte)}` : ""}`}
                className="btn2"
              >
                + Nouvelle parcelle
              </Link>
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
                            <Menu
                              id={p.id}
                              libelle={p.libelleActions}
                              suppression={p.suppression}
                              menu={menu}
                              setMenu={setMenu}
                              hrefModifier={`/admin/parcelles/${p.id}/modifier${q}`}
                              demanderSuppression={() => setASupprimer({ question: p.suppression.confirmation, supprimer: () => supprimerParcelleAction(p.id) })}
                            />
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
              <Link href={`/admin/champs/nouveau${q}`} className="btn2">+ Nouveau champ</Link>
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
                    <Menu
                      id={c.id}
                      libelle={c.libelleActions}
                      suppression={c.suppression}
                      menu={menu}
                      setMenu={setMenu}
                      hrefModifier={`/admin/champs/${c.id}/modifier`}
                      demanderSuppression={() => setASupprimer({ question: c.suppression.confirmation, supprimer: () => supprimerChampAction(c.id) })}
                    />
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
                  className={classe("bouton-controle", ctrl.ok ? "ok" : "ko")}
                  onClick={() => {
                    setMenu(null);
                    setControle(!controle);
                  }}
                >
                  {ctrl.libelle}
                </button>
                {controle && (
                  <div className={classe("detail-controle", ctrl.ok ? "ok" : "ko")}>
                    <button type="button" aria-label="Fermer le détail du contrôle" className="croix" onClick={() => setControle(false)}>
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                    </button>
                    <span>Total de l&apos;assolement : <b>{texteHa(totalAssol)} ha</b></span>
                    <span>Total des champs déclarés : <b>{texteHa(ctrl.totalChampsHa.valeur)} ha</b></span>
                    <b className="message">{ctrl.message}</b>
                    {ctrl.champsAVerifier.length > 0 && (
                      <>
                        <b className="titre-erreurs">Champs à vérifier :</b>
                        {ctrl.champsAVerifier.map((e) => (
                          <span key={e}>{e}</span>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
            {bandeauAssol && <p role="alert" className="bandeau-erreur">{bandeauAssol}</p>}
            <div>
              <table className="tableau-admin tableau-assolement">
                <thead>
                  <tr>
                    <th scope="col">Champ</th>
                    <th scope="col" className="obs">Culture</th>
                    <th scope="col">Surface (ha)</th>
                    <th scope="col"><span className="sr-only">Retirer</span></th>
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l, i) => {
                    const bloque = !!l.raisonRetrait; // des livraisons y sont rattachées
                    const messages = erreursAssol[i]?.length ? erreursAssol[i] : [];
                    const couleur = vue.assolement.optionsCulture.find((o) => o.valeur === l.cultureId)?.couleur ?? "#6B7280";
                    const nomChamp = (l.champId && champsVue.get(l.champId)?.nom.valeur) || "";
                    return [
                      <tr key={l.cle} className={classe(messages.length > 0 && "erreur")}>
                        <td>
                          <label htmlFor={`as-ch-${l.cle}`} className="sr-only">Champ</label>
                          <select id={`as-ch-${l.cle}`} className="sel" value={l.champId ?? ""} disabled={bloque && !!l.champId} title={bloque ? l.raisonRetrait! : undefined} onChange={(e) => majLigne(l.cle, { champId: e.target.value || null })}>
                            <option value="">Choisir un champ</option>
                            {vue.assolement.optionsChamp.map((o) => (
                              <option key={o.valeur} value={o.valeur}>{o.libelle}</option>
                            ))}
                          </select>
                          {messages.map((m) => (
                            <span key={m} className="message-ligne">{m}</span>
                          ))}
                        </td>
                        <td className="obs">
                          <span className="culture-ligne">
                            <span aria-hidden="true" className="pastille" style={{ background: couleur }} />
                            <label htmlFor={`as-cu-${l.cle}`} className="sr-only">Culture</label>
                            <select id={`as-cu-${l.cle}`} className="sel" value={l.cultureId ?? ""} disabled={bloque && !!l.cultureId} title={bloque ? l.raisonRetrait! : undefined} onChange={(e) => majLigne(l.cle, { cultureId: e.target.value || null })}>
                              <option value="">Choisir une culture</option>
                              {vue.assolement.optionsCulture.map((o) => (
                                <option key={o.valeur} value={o.valeur}>{o.libelle}</option>
                              ))}
                            </select>
                          </span>
                        </td>
                        <td>
                          <input
                            aria-label={`Surface ${nomChamp}`.trim()}
                            type="text"
                            inputMode="decimal"
                            className="saisie-surface"
                            value={l.surface}
                            onChange={(e) => majLigne(l.cle, { surface: e.target.value })}
                          />
                        </td>
                        <td className="retirer">
                          {l.raisonRetrait ? (
                            <span className="bouton-retirer inactif" aria-disabled="true" title={l.raisonRetrait}>Retirer</span>
                          ) : (
                            <button type="button" className="bouton-retirer" onClick={() => setARetirer(l.cle)}>Retirer</button>
                          )}
                        </td>
                      </tr>,
                      aRetirer === l.cle && (
                        <tr key={`r-${l.cle}`}>
                          <td colSpan={4}>
                            <span role="alertdialog" aria-label="Confirmer le retrait" className="confirmer-dedans">
                              <span>Retirer cette ligne de l&apos;assolement ?</span>
                              <button
                                type="button"
                                className="bouton-supprimer petit"
                                onClick={() => {
                                  setLignes((ls) => ls.filter((x) => x.cle !== l.cle));
                                  setErreursAssol((e) => e.filter((_, k) => k !== i));
                                  setARetirer(null);
                                  setModifie(true);
                                }}
                              >
                                Oui, supprimer
                              </button>
                              <button type="button" className="bouton-fermer petit" autoFocus onClick={() => setARetirer(null)}>Non, garder</button>
                            </span>
                          </td>
                        </tr>
                      ),
                    ];
                  })}
                  <tr className="total">
                    <td colSpan={2}>Total de l&apos;assolement</td>
                    <td>{texteHa(totalAssol)}</td>
                    <td />
                  </tr>
                </tbody>
              </table>
              <div className="pied-assolement">
                <button
                  type="button"
                  className="btn2 ajouter-ligne"
                  onClick={() => {
                    setLignes((ls) => [...ls, { cle: prochaine, id: null, champId: null, cultureId: null, surface: "", raisonRetrait: null }]);
                    setProchaine((n) => n + 1);
                    setModifie(true);
                  }}
                >
                  + Ajouter une ligne
                </button>
                {modifie && (
                  <span className="boutons-assolement">
                    <button
                      type="button"
                      className="btn2"
                      onClick={() => {
                        setLignes(depart());
                        setAffichees(idsEnBase());
                        setErreursAssol([]);
                        setBandeauAssol(null);
                        setModifie(false);
                      }}
                    >
                      Annuler les modifications
                    </button>
                    <button type="button" className="enregistrer" onClick={enregistrerAssolement} disabled={enCours} aria-busy={enCours}>
                      {enCours ? "Enregistrement…" : "Enregistrer l'assolement"}
                    </button>
                  </span>
                )}
              </div>
            </div>
          </>
        )}

        {onglet === "cultures" && (
          <div className="admin-corps">
            <div className="cultures-liste">
              <h2>
                Cultures <span className="sous-titre">{vue.cultures.sousTitre}</span>
              </h2>
              {messageCultures && <p role="alert" className="message-erreur">{messageCultures}</p>}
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
                  {vue.cultures.lignes.map((c) => {
                    const edition = mesuresEditees?.id === c.id ? mesuresEditees : null;
                    return (
                      <tr key={c.id}>
                        <td className={classe("b", "nom-culture", etat(c.nom))}>
                          <span aria-hidden="true" className="pastille" style={{ background: c.couleur }} />
                          {c.nom.texte}
                        </td>
                        <td className="obs">
                          <span role="group" aria-label={`Dans l'assolement : ${c.nom.texte}`} className="choix-affichee">
                            {([true, false] as const).map((v) => (
                              <button
                                key={String(v)}
                                type="button"
                                aria-pressed={c.affichee === v}
                                className={classe("tg", c.affichee === v && "on")}
                                disabled={enCours}
                                onClick={() => c.affichee !== v && action(() => modifierCultureAction({ id: c.id, affichee: v }))}
                              >
                                {v ? "Affichée" : "Masquée"}
                              </button>
                            ))}
                          </span>
                        </td>
                        <td className="obs livraison">
                          {edition ? (
                            <span className="edition-mesures">
                              <span role="group" aria-label={`Champs de la livraison : ${c.nom.texte}`} className="mesures">
                                {vue.cultures.mesures.map((m) => {
                                  const on = edition.mesures.includes(m);
                                  return (
                                    <button key={m} type="button" aria-pressed={on} className={classe("ck", on && "on")} onClick={() => setMesuresEditees({ id: c.id, mesures: basculer(edition.mesures, m) })}>
                                      <span className="bx">{on ? "✓" : ""}</span>
                                      {m}
                                    </button>
                                  );
                                })}
                              </span>
                              <span className="boutons-assolement">
                                <button type="button" className="btn2" onClick={() => setMesuresEditees(null)}>Annuler</button>
                                <button
                                  type="button"
                                  className="enregistrer"
                                  disabled={enCours}
                                  onClick={() => action(() => modifierCultureAction({ id: c.id, mesures: edition.mesures }), () => setMesuresEditees(null))}
                                >
                                  Enregistrer
                                </button>
                              </span>
                            </span>
                          ) : (
                            c.texteLivraison
                          )}
                        </td>
                        <td className="modifier">
                          {c.modifiable && !edition && (
                            <button type="button" aria-label={`Modifier les champs de la livraison : ${c.nom.texte}`} className="tg" onClick={() => setMesuresEditees({ id: c.id, mesures: c.mesures })}>
                              Modifier
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="nouvelle-culture">
              <h2>Nouvelle culture</h2>
              <div className="champ-nc">
                <label htmlFor="nc">Nom</label>
                <input
                  id="nc"
                  type="text"
                  placeholder="ex. Pois"
                  value={nc.nom}
                  className={classe(!!erreurNc && "en-erreur")}
                  aria-invalid={!!erreurNc}
                  aria-describedby={erreurNc ? "e-nc" : undefined}
                  onChange={(e) => setNc({ ...nc, nom: e.target.value })}
                />
                {erreurNc && <span id="e-nc" role="alert" className="message-erreur">{erreurNc}</span>}
              </div>
              <div className="champ-nc">
                <span id="lab-co">Couleur</span>
                <div role="group" aria-labelledby="lab-co" className="couleurs">
                  {vue.cultures.palette.map((c, i) => {
                    const on = c === nc.couleur;
                    return (
                      <button key={c} type="button" aria-pressed={on} aria-label={`Couleur ${i + 1}`} className={classe("sw2", on && "on")} onClick={() => setNc({ ...nc, couleur: c })}>
                        <span style={{ background: c }} />
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="champ-nc">
                <span id="lab-lv">Champs de la livraison</span>
                <div role="group" aria-labelledby="lab-lv" className="mesures">
                  {vue.cultures.mesures.map((m) => {
                    const on = nc.mesures.includes(m);
                    return (
                      <button key={m} type="button" aria-pressed={on} className={classe("ck", on && "on")} onClick={() => setNc({ ...nc, mesures: basculer(nc.mesures, m) })}>
                        <span className="bx">{on ? "✓" : ""}</span>
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                className="bouton-ajouter"
                disabled={enCours}
                onClick={() =>
                  demarrer(async () => {
                    const r = await appeler<ResultatCulture>(() => creerCultureAction(nc), (message) => ({ ok: false, message }));
                    if (r.ok) {
                      setErreurNc(null);
                      setNc({ nom: "", couleur: vue.cultures.couleurProposee, mesures: [] });
                      router.refresh();
                    } else setErreurNc(r.erreurNom ?? r.message);
                  })
                }
              >
                Ajouter la culture
              </button>
            </div>
          </div>
        )}
      </div>
      {aSupprimer && (
        <ConfirmerSuppression
          question={aSupprimer.question}
          supprimer={aSupprimer.supprimer}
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
