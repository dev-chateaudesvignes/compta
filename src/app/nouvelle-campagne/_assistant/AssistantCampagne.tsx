"use client";
/**
 * Assistant « Nouvelle campagne » (maquette NouvelleCampagne.dc.html) : Champs → Cultures → Report de stock.
 * Rien n'est écrit avant « Créer la campagne », confirmé dans une fenêtre.
 */
import { appeler } from "@/components/envoi";
import Link from "next/link";
import { useRef, useState, useTransition, type KeyboardEvent } from "react";
import { optionsParcelles, type ParcelleCalc } from "@/lib/calculs/admin";
import { nombreFr } from "@/lib/calculs/format";
import { valeurReport, type PropositionReport } from "@/lib/calculs/stock";
import {
  contexteChamp,
  ERREUR_CULTURES,
  lignesDeDepart,
  quantiteReportee,
  surfaceDeLaLigne,
  surfaceGrise,
  validerChamps,
  validerReport,
  type CultureProposee,
  type ErreursChamps,
  type LigneChampSaisie,
  type SourceChamp,
} from "@/lib/formulaires/campagne";
import { creerCampagneAction } from "../actions";

type Props = {
  annee: number;
  nom: string;
  precedente: string;
  /** La campagne précédente est encore en cours : elle sera terminée. */
  cloture: boolean;
  sources: SourceChamp[];
  parcelles: ParcelleCalc[];
  cultures: CultureProposee[];
  propositions: PropositionReport[];
};

const ETAPES = ["Champs", "Cultures", "Report de stock"] as const;
const quantite = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 3 });

export function AssistantCampagne({ annee, nom, precedente, cloture, sources, parcelles, cultures, propositions }: Props) {
  const [etape, setEtape] = useState(1);
  const [lignes, setLignes] = useState<LigneChampSaisie[]>(() => lignesDeDepart(sources));
  const [cochees, setCochees] = useState<string[]>(() => cultures.filter((c) => c.cochee).map((c) => c.id));
  const [quantites, setQuantites] = useState<Record<string, string>>({});
  const [recherche, setRecherche] = useState<{ cle: string; texte: string } | null>(null);
  const [erreursChamps, setErreursChamps] = useState<ErreursChamps>({});
  const [erreursReport, setErreursReport] = useState<Record<string, string>>({});
  const [bandeau, setBandeau] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const [fait, setFait] = useState<{ slug: string; recap: { k: string; v: string }[] } | null>(null);
  const [enCours, demarrer] = useTransition();
  const compteur = useRef(0);

  const enHaut = () => window.scrollTo({ top: 0 });
  const aller = (n: number) => {
    setEtape(n);
    setBandeau(null);
    setRecherche(null);
    enHaut();
  };
  const changer = (cle: string, c: Partial<LigneChampSaisie>) => setLignes((ls) => ls.map((l) => (l.cle === cle ? { ...l, ...c } : l)));

  function suivant() {
    setRecherche(null);
    let erreur: string | null = null;
    if (etape === 1) {
      const r = validerChamps(lignes, sources, parcelles);
      setErreursChamps(r.ok ? {} : r.erreurs);
      if (!r.ok) erreur = r.bandeau;
    } else if (etape === 2) {
      if (!cochees.length) erreur = ERREUR_CULTURES;
    } else {
      const r = validerReport(propositions, quantites);
      setErreursReport(r.ok ? {} : r.erreurs);
      if (!r.ok) erreur = r.bandeau;
    }
    if (erreur) {
      setBandeau(erreur);
      enHaut();
    } else if (etape < 3) aller(etape + 1);
    else {
      setBandeau(null);
      setConfirmer(true);
    }
  }

  const creer = () =>
    demarrer(async () => {
      const r = await appeler<Awaited<ReturnType<typeof creerCampagneAction>>>(
        () => creerCampagneAction({ annee, champs: lignes, cultures: cochees, quantites }),
        (message) => ({ ok: false, bandeau: message }),
      );
      setConfirmer(false);
      if (r.ok) setFait(r);
      else {
        if ("etape" in r && r.etape) setEtape(r.etape);
        setErreursChamps(("erreursChamps" in r && r.erreursChamps) || {});
        setErreursReport(("erreursReport" in r && r.erreursReport) || {});
        setBandeau(r.bandeau);
      }
      enHaut();
    });

  const reprises = lignes.filter((l) => l.repris);
  const surfaces = new Map(lignes.map((l) => [l.cle, surfaceGrise(l, lignes, sources, parcelles)]));
  const totalHa = reprises.reduce((a, l) => a + (surfaceDeLaLigne(l, surfaces.get(l.cle) ?? null) ?? 0), 0);
  const reports = propositions.map((p) => {
    const q = quantiteReportee(p, quantites[p.stockProduitId]);
    return { p, q, valeur: q === 0 ? 0 : valeurReport(p, q) };
  });
  const nbReportes = reports.filter((r) => (r.q ?? 0) > 0).length;

  return (
    <main className="contenu formulaire formulaire-achat formulaire-usage formulaire-admin assistant-campagne">
      {recherche && <button type="button" tabIndex={-1} aria-label="Fermer le menu" className="voile-menu" onClick={() => setRecherche(null)} />}
      <div className="entete-formulaire">
        <div>
          <h1>Nouvelle campagne {nom}</h1>
          <p className="campagne-formulaire">Du 1er juillet {annee - 1} au 30 juin {annee}</p>
        </div>
        {!fait && <Link href="/" className="annuler">Retour à la synthèse</Link>}
      </div>

      {fait ? (
        <div className="fait">
          <div className="rond-fait">
            <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
          </div>
          <h2 role="status">Campagne {nom} créée</h2>
          <dl className="recap">
            {fait.recap.map((r) => (
              <div key={r.k}>
                <dt>{r.k}</dt>
                <dd>{r.v}</dd>
              </div>
            ))}
          </dl>
          <div className="boutons-fait">
            <Link href={`/admin?campagne=${fait.slug}&onglet=assolement`} className="enregistrer">Faire l&apos;assolement</Link>
            <Link href={`/?campagne=${fait.slug}`} className="enregistrer secondaire">Retour à la synthèse</Link>
          </div>
        </div>
      ) : (
        <>
          <ol aria-label="Étapes" className="etapes">
            {ETAPES.map((e, i) => (
              <li key={e} className={i + 1 === etape ? "on" : i + 1 < etape ? "passee" : ""} aria-current={i + 1 === etape ? "step" : undefined}>
                <span className="num">{i + 1 < etape ? "✓" : i + 1}</span>
                {e}
              </li>
            ))}
          </ol>
          {bandeau && <div role="alert" className="bandeau-erreur">{bandeau}</div>}

          {etape === 1 && (
            <section aria-labelledby="t1" className="cadre-usage">
              <div className="entete-ligne">
                <h2 id="t1">Champs repris de la campagne {precedente}</h2>
                <button
                  type="button"
                  className="bouton-ajouter-parcelle"
                  onClick={() => setLignes([...lignes, { cle: `nouveau-${++compteur.current}`, nouveau: true, nom: "", repris: true, parcelles: [], surface: "" }])}
                >
                  + Nouveau champ
                </button>
              </div>
              <table>
                <thead>
                  <tr><th scope="col">Reprendre</th><th scope="col">Champ</th><th scope="col">Parcelles</th><th scope="col" className="droite">Surface PAC (ha)</th></tr>
                </thead>
                <tbody>
                  {lignes.map((l) => {
                    const err = erreursChamps[l.cle] ?? {};
                    const grise = surfaces.get(l.cle) ?? null;
                    const ctx = contexteChamp(lignes, parcelles, l.cle);
                    const ouvert = recherche?.cle === l.cle;
                    const nomLigne = l.nom || "nouveau champ";
                    return (
                      <tr key={l.cle} className={l.repris ? "" : "non-repris"}>
                        <td>
                          {l.nouveau ? (
                            <button type="button" className="retirer" onClick={() => setLignes(lignes.filter((x) => x.cle !== l.cle))}>Retirer</button>
                          ) : (
                            <button
                              type="button"
                              className="coche"
                              aria-pressed={l.repris}
                              aria-label={`Reprendre ${l.nom}`}
                              disabled={sources.some((s) => s.cle === l.cle && s.dejaCree)}
                              onClick={() => changer(l.cle, { repris: !l.repris })}
                            >
                              <span className="case" aria-hidden="true">{l.repris ? "✓" : ""}</span>
                              {l.repris ? "Oui" : "Non"}
                            </button>
                          )}
                        </td>
                        <td className="nom">
                          {l.nouveau ? (
                            <input className={`saisie${err.nom ? " en-erreur" : ""}`} aria-label="Nom du nouveau champ" aria-invalid={!!err.nom} value={l.nom} onChange={(e) => changer(l.cle, { nom: e.target.value })} />
                          ) : (
                            l.nom
                          )}
                          {err.nom && <span role="alert" className="message-erreur">{err.nom}</span>}
                        </td>
                        <td className="cellule-parcelles">
                          <div className="parcelles-choisies">
                            {l.parcelles.map((id) => {
                              const section = parcelles.find((p) => p.id === id)?.section ?? "à vérifier";
                              return (
                                <span key={id} className="etiquette-parcelle">
                                  {section}
                                  <button type="button" disabled={!l.repris} aria-label={`Retirer ${section} de ${nomLigne}`} onClick={() => changer(l.cle, { parcelles: l.parcelles.filter((x) => x !== id) })}>✕</button>
                                </span>
                              );
                            })}
                            <button type="button" className="bouton-ajouter-parcelle" disabled={!l.repris} aria-label={`Ajouter une parcelle à ${nomLigne}`} aria-haspopup="listbox" aria-expanded={ouvert} onClick={() => setRecherche(ouvert ? null : { cle: l.cle, texte: "" })}>
                              + Parcelle
                            </button>
                          </div>
                          {ouvert && (
                            <div className="menu-produits">
                              <input className="saisie fin" type="search" aria-label="Rechercher une parcelle" placeholder="Rechercher (section ou lieu-dit)…" autoFocus value={recherche.texte} onChange={(e) => setRecherche({ cle: l.cle, texte: e.target.value })} />
                              <div role="listbox" aria-label="Parcelles" className="liste-produits">
                                {optionsParcelles(ctx, l.parcelles, recherche.texte).map((o) => (
                                  <button key={o.id} type="button" role="option" aria-selected={false} className="option-produit option-stock" onClick={() => { changer(l.cle, { parcelles: [...l.parcelles, o.id] }); setRecherche(null); }}>
                                    <span><b>{o.section}</b> <span className="famille-option">{o.lieuDit} {o.deja}</span></span>
                                    <span className="dispo-option">{o.surfacePac} ha</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="droite">
                          <input className={`saisie courte${err.surface ? " en-erreur" : ""}`} type="text" inputMode="decimal" aria-label={`Surface PAC ${nomLigne}`} aria-invalid={!!err.surface} disabled={!l.repris} placeholder={grise === null ? "" : grise.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })} value={l.surface} onChange={(e) => changer(l.cle, { surface: e.target.value })} />
                          {err.surface && <span role="alert" className="message-erreur">{err.surface}</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot><tr><td colSpan={3}>{reprises.length} {reprises.length > 1 ? "champs repris" : "champ repris"}</td><td className="droite">{nombreFr(totalHa, 2)}</td></tr></tfoot>
              </table>
            </section>
          )}

          {etape === 2 && (
            <section aria-labelledby="t2" className="cadre-usage">
              <h2 id="t2">Cultures de la campagne {nom}</h2>
              <div role="group" aria-labelledby="t2" className="choix-cultures">
                {cultures.map((c) => {
                  const on = cochees.includes(c.id);
                  return (
                    <button key={c.id} type="button" className="coche" aria-pressed={on} disabled={c.verrouillee} style={on ? { borderColor: c.couleur } : undefined} onClick={() => setCochees(on ? cochees.filter((x) => x !== c.id) : [...cochees, c.id])}>
                      <span className="case" aria-hidden="true">{on ? "✓" : ""}</span>
                      <span className="couleur" style={{ background: c.couleur }} />
                      {c.nom}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {etape === 3 && (
            <section aria-labelledby="t3" className="cadre-usage">
              <h2 id="t3">Report de stock au 1er juillet {annee - 1}</h2>
              <table>
                <thead>
                  <tr><th scope="col">Produit</th><th scope="col">Famille</th><th scope="col" className="droite">Stock au 30/06/{annee - 1}</th><th scope="col" className="droite">Quantité reportée</th><th scope="col" className="droite">Valeur (€)</th></tr>
                </thead>
                <tbody>
                  {reports.map(({ p, valeur }) => {
                    const err = erreursReport[p.stockProduitId];
                    const produit = p.nom.valeur ?? "à vérifier";
                    return (
                      <tr key={p.stockProduitId}>
                        <td className="nom">{produit}</td>
                        <td>{p.famille ?? "—"}</td>
                        <td className="droite">
                          {quantite(p.quantite)} {p.unite}
                          {p.aVerifier && <span className="stock-a-verifier">à vérifier</span>}
                        </td>
                        <td className="droite">
                          <span className="quantite-unite">
                            <input className={`saisie courte${err ? " en-erreur" : ""}`} type="text" inputMode="decimal" aria-label={`Quantité reportée ${produit}`} aria-invalid={!!err} placeholder={quantite(p.quantite)} value={quantites[p.stockProduitId] ?? ""} onChange={(e) => setQuantites({ ...quantites, [p.stockProduitId]: e.target.value })} />
                            <span>{p.unite}</span>
                          </span>
                          {err && <span role="alert" className="message-erreur">{err}</span>}
                        </td>
                        <td className="droite nom">{valeur === null ? "—" : nombreFr(valeur, 2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot><tr><td colSpan={4}>{nbReportes} {nbReportes > 1 ? "produits reportés" : "produit reporté"}</td><td className="droite">{nombreFr(reports.reduce((a, r) => a + (r.valeur ?? 0), 0), 2)}</td></tr></tfoot>
              </table>
            </section>
          )}

          <div className="pied-formulaire">
            {etape === 1 ? (
              <Link href="/" className="annuler">Annuler</Link>
            ) : (
              <button type="button" className="enregistrer secondaire" onClick={() => aller(etape - 1)} disabled={enCours}>← Étape précédente</button>
            )}
            <button type="button" className="enregistrer" onClick={suivant} disabled={enCours}>{etape < 3 ? "Étape suivante →" : `Créer la campagne ${nom}`}</button>
          </div>
        </>
      )}

      {confirmer && (
        <div className="fond-detail">
          <div role="alertdialog" aria-modal="true" aria-labelledby="conf-campagne" className="fenetre-detail fenetre-confirmer" onKeyDown={(e: KeyboardEvent) => e.key === "Escape" && !enCours && setConfirmer(false)}>
            <h2 id="conf-campagne">
              Créer la campagne {nom} ?{cloture && ` La campagne ${precedente} sera terminée : plus de sortie de stock.`}
            </h2>
            <div className="boutons-detail">
              <button type="button" autoFocus className="bouton-fermer" disabled={enCours} onClick={() => setConfirmer(false)}>Non, revenir</button>
              <button type="button" className="enregistrer" disabled={enCours} aria-busy={enCours} onClick={creer}>{enCours ? "Création…" : "Oui, créer"}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
