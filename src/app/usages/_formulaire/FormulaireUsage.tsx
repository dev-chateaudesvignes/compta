"use client";
/**
 * Formulaire Nouvel / Modifier usage = sortie de stock (maquettes NouvelUsage / ModifierUsage.dc.html). Disponible à
 * la date, valeur au prix moyen pondéré glissant et usage par culture calculés à l'écran ; le serveur refait les
 * mêmes contrôles (src/lib/formulaires/usage.ts) avant d'écrire.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { memeCulture, reprendreParts, useChangementDeCampagne } from "@/components/changement-campagne";
import { appeler, useEssais } from "@/components/envoi";
import { Neuf } from "@/components/Neuf";
import { QuestionCampagne, useQuestionCampagne } from "@/components/QuestionCampagne";
import type { CultureAchat } from "@/lib/calculs/achats";
import { nombreFr } from "@/lib/calculs/format";
import { produitsEnStock } from "@/lib/calculs/usages";
import { calculerUsage, type DonneesStock, type ErreursUsage, type SaisieUsageBrute } from "@/lib/formulaires/usage";
import type { CampagneDuFormulaire } from "@/lib/donnees/campagnes";
import { enregistrerUsageAction, type ResultatUsage } from "../actions";

type Props = {
  /** N° de la sortie (Modifier). */
  numero?: string;
  campagne: { slug: string; nom: string };
  campagnes: CampagneDuFormulaire[];
  cultures: CultureAchat[];
  donnees: DonneesStock;
  initiale: SaisieUsageBrute;
  retour: string;
};

const eur = (x: number) => `${nombreFr(x, 2)} €`;
const qte = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 3 });
const COCHE = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>;
const FLECHE = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;

export function FormulaireUsage(props: Props) {
  return <Neuf signature={JSON.stringify(props.initiale)} formulaire={Formulaire} props={props} />;
}

function Formulaire({ numero, campagne, campagnes, cultures, donnees, initiale, retour, enregistre }: Props & { enregistre: () => void }) {
  const router = useRouter();
  const modifier = numero !== undefined;
  const [s, setS] = useState<SaisieUsageBrute>(initiale);
  const [erreurs, setErreurs] = useState<ErreursUsage>({});
  const [bandeau, setBandeau] = useState<string | null>(null);
  const [recap, setRecap] = useState<{ k: string; v: string }[] | null>(null);
  const [recherche, setRecherche] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const essais = useEssais<SaisieUsageBrute>();
  const qc = useQuestionCampagne({ campagne, campagnes, dateEnregistree: modifier ? initiale.date : undefined });
  useChangementDeCampagne(campagne.slug, { cultures, stocks: donnees.stocks }, (avant) => {
    const trouver = memeCulture(avant.cultures, cultures);
    setS((x) => {
      const produit = avant.stocks.find((st) => st.id === x.stockProduitId)?.produit;
      return {
        ...x,
        stockProduitId: (produit && donnees.stocks.find((st) => st.produit === produit)?.id) ?? null,
        cochees: x.cochees.flatMap((c) => trouver(c) ?? []),
        saisies: reprendreParts(x.saisies, trouver),
      };
    });
    setErreurs({});
    setBandeau(null);
  });

  const maj = (o: Partial<SaisieUsageBrute>) => setS((x) => ({ ...x, ...o }));
  const remplace = modifier ? numero : null;
  const c = calculerUsage(s, { ...donnees, cultures, remplace });
  // Liste des produits : la sortie modifiée ne compte pas (son produit retourne au disponible).
  const usagesSansElle = donnees.usages.filter((u) => (u.numeroSortie || u.id) !== remplace);
  const produits = produitsEnStock({ ...donnees, usages: usagesSansElle }, recherche ?? "");
  const choisi = produitsEnStock({ ...donnees, usages: usagesSansElle }).find((p) => p.stockProduitId === s.stockProduitId);
  const unite = c.stock?.unite ?? "";
  const sim = c.simulation;
  const rep = c.repartition;

  function enregistrer(confirme = false) {
    if (enCours) return;
    const controler = !confirme && qc.aPoser(s.date);
    demarrer(async () => {
      const debut = Date.now();
      const saisie = { ...s, saisies: Object.fromEntries(Object.entries(s.saisies).filter(([, v]) => v.trim() !== "")) };
      const r = await appeler<ResultatUsage>(
        () => enregistrerUsageAction({ numero, campagne: campagne.slug, controler, saisie, essais: essais.joindre() }),
        (message) => ({ ok: false, erreurs: {}, bandeau: message, incertain: true }),
      );
      essais.noter(saisie, debut, r);
      if (r.ok) {
        enregistre();
        setRecap(r.recap);
        setErreurs({});
        setBandeau(null);
        router.refresh(); // stock à jour pour « + Saisir un autre usage »
      } else {
        setErreurs(r.erreurs);
        setBandeau(r.bandeau);
        if (r.aConfirmer) return qc.demander(s.date);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  function recommencer() {
    setRecap(null);
    setS({ ...initiale, stockProduitId: null, quantite: "", cochees: [], saisies: {} });
  }

  return (
    <main className="contenu formulaire formulaire-achat formulaire-usage">
      {qc.question && (
        <QuestionCampagne
          question={qc.question}
          chemin={modifier ? undefined : "/usages/nouvel"}
          fermer={qc.fermer}
          garder={() => {
            qc.confirmer();
            enregistrer(true);
          }}
        />
      )}
      {recherche !== null && <button type="button" tabIndex={-1} aria-label="Fermer le menu" className="voile-menu" onClick={() => setRecherche(null)} />}
      <div className="entete-formulaire">
        <div>
          <h1>{modifier ? "Modifier l'usage" : "Nouvel usage"}</h1>
          <p className="campagne-formulaire">Campagne {campagne.nom}</p>
        </div>
        <Link href={retour} className="annuler">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          Retour aux usages
        </Link>
      </div>

      {recap ? (
        <div className="fait">
          <div className="rond-fait">
            <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
          </div>
          <h2 role="status">{modifier ? "Usage modifié" : "Usage enregistré"}</h2>
          <dl className="recap">
            {recap.map((r) => (
              <div key={r.k}>
                <dt>{r.k}</dt>
                <dd>{r.v}</dd>
              </div>
            ))}
          </dl>
          <div className="boutons-fait">
            {!modifier && (
              <button type="button" className="enregistrer" onClick={recommencer}>
                + Saisir un autre usage
              </button>
            )}
            <Link href={retour} className="enregistrer secondaire">Voir les usages</Link>
          </div>
        </div>
      ) : (
        <>
          {bandeau && (
            <div role="alert" className="bandeau-erreur">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5v.5" /></svg>
              {bandeau}
            </div>
          )}

          <section aria-label="L'usage" className="cadre-usage">
            <div className="famille-produit">
              <div className="groupe">
                <label htmlFor="u-date" className="etiquette">Date</label>
                <input
                  id="u-date"
                  className={`saisie${erreurs.date ? " en-erreur" : ""}`}
                  type="date"
                  value={s.date}
                  onChange={(e) => maj({ date: e.target.value })}
                  aria-invalid={!!erreurs.date}
                  aria-describedby={erreurs.date ? "eu-date" : undefined}
                />
                {erreurs.date && <span id="eu-date" role="alert" className="message-erreur">{erreurs.date}</span>}
              </div>

              <div className="groupe choix-produit">
                <span className="etiquette" id="u-lab-produit">Produit en stock</span>
                <button
                  type="button"
                  className={`saisie bouton-produit${erreurs.produit ? " en-erreur" : ""}${choisi ? "" : " gris"}`}
                  aria-labelledby="u-lab-produit"
                  aria-haspopup="listbox"
                  aria-expanded={recherche !== null}
                  aria-describedby={erreurs.produit ? "eu-produit" : undefined}
                  onClick={() => setRecherche(recherche === null ? "" : null)}
                >
                  <span>{choisi ? `${choisi.nom} — ${choisi.texteDisponible}` : "Choisir un produit en stock"}</span>
                  {FLECHE}
                </button>
                {erreurs.produit && <span id="eu-produit" role="alert" className="message-erreur">{erreurs.produit}</span>}
                {recherche !== null && (
                  <div className="menu-produits">
                    <label htmlFor="u-recherche" className="sr-only">Rechercher un produit</label>
                    <input
                      id="u-recherche"
                      className="saisie fin"
                      type="search"
                      placeholder="Rechercher…"
                      autoFocus
                      value={recherche}
                      onChange={(e) => setRecherche(e.target.value)}
                    />
                    <div role="listbox" aria-label="Produits en stock" className="liste-produits">
                      {produits.map((p) => (
                        <button
                          key={p.stockProduitId}
                          type="button"
                          role="option"
                          aria-selected={p.stockProduitId === s.stockProduitId}
                          className={`option-produit option-stock${p.stockProduitId === s.stockProduitId ? " on" : ""}`}
                          onClick={() => {
                            maj({ stockProduitId: p.stockProduitId, saisies: s.mode === "qte" ? {} : s.saisies });
                            setRecherche(null);
                          }}
                        >
                          <span>
                            <b>{p.nom}</b> <span className="famille-option">{p.famille ?? ""}</span>
                          </span>
                          <span className="dispo-option">{p.texteDisponible}</span>
                        </button>
                      ))}
                      {!produits.length && <p className="aucun-produit">Aucun produit en stock ne correspond.</p>}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="deux-colonnes">
              <div className="groupe">
                <label htmlFor="u-quantite" className="etiquette">Quantité sortie du stock</label>
                <div className="saisie-unite">
                  <input
                    id="u-quantite"
                    className={`saisie${erreurs.quantite ? " en-erreur" : ""}`}
                    type="text"
                    inputMode="decimal"
                    value={s.quantite}
                    onChange={(e) => maj({ quantite: e.target.value })}
                    aria-invalid={!!erreurs.quantite}
                    aria-describedby={erreurs.quantite ? "eu-quantite" : undefined}
                  />
                  <span className="unite">{unite || "—"}</span>
                </div>
                {sim && <span className="formule">Disponible : {qte(sim.disponibleQte)}{unite ? ` ${unite}` : ""}</span>}
                {erreurs.quantite && <span id="eu-quantite" role="alert" className="message-erreur">{erreurs.quantite}</span>}
              </div>
              <div className="bloc-valeur">
                <span className="etiquette">Valeur de l&apos;usage</span>
                <b>{sim?.valeurEur != null ? eur(sim.valeurEur) : "—"}</b>
                <span className="formule">
                  = quantité × prix moyen pondéré ·{" "}
                  {sim?.pmp != null ? `Prix moyen pondéré : ${nombreFr(sim.pmp, 2)} €/${unite}` : "Choisissez un produit"}
                </span>
              </div>
            </div>

            <div className={`bloc-usage${erreurs.repartition ? " en-erreur" : ""}`}>
              <div className="tete-usage">
                <span className="colonne">
                  <span className="etiquette" id="u-lab-cultures">Usage par culture</span>
                  <span className="formule">% proposés au prorata des surfaces des cultures cochées</span>
                </span>
                <div role="group" aria-label="Répartir en" className="segments">
                  {(["pct", "qte"] as const).map((m) => (
                    <button key={m} type="button" className={`seg${s.mode === m ? " on" : ""}`} aria-pressed={s.mode === m} onClick={() => maj({ mode: m, saisies: {} })}>
                      {m === "pct" ? "en %" : `en ${unite || "unité"}`}
                    </button>
                  ))}
                </div>
              </div>
              <div role="group" aria-labelledby="u-lab-cultures" className="lignes-usage">
                {cultures.map((cu, i) => {
                  const p = rep.parts[i];
                  const on = p.cochee;
                  return (
                    <div key={cu.syntheseId} className="ligne-usage" style={{ borderColor: on ? cu.couleur : "#C9CEC6" }}>
                      <button
                        type="button"
                        aria-pressed={on}
                        className="coche-culture"
                        onClick={() =>
                          maj({ cochees: on ? s.cochees.filter((x) => x !== cu.syntheseId) : [...s.cochees, cu.syntheseId], saisies: {} })
                        }
                      >
                        <span className={`case${on ? " on" : ""}`}>{on && COCHE}</span>
                        <span className="pastille-culture" style={{ background: cu.couleur }} />
                        {cu.nom}
                      </button>
                      {on && (
                        <>
                          <span className="saisie-unite">
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Part ${cu.nom}`}
                              className="saisie part-usage"
                              value={s.saisies[cu.syntheseId] ?? ""}
                              placeholder={p.proposee === null ? "" : s.mode === "pct" ? nombreFr(p.proposee, 0) : qte(p.proposee)}
                              onChange={(e) => maj({ saisies: { ...s.saisies, [cu.syntheseId]: e.target.value } })}
                            />
                            <span className="unite">{s.mode === "pct" ? "%" : unite}</span>
                          </span>
                          <b className="montant-usage">{p.montantEur === null ? "—" : eur(p.montantEur)}</b>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="montant-affecte">
                <span className="colonne">
                  <span className="etiquette">Montant affecté</span>
                  <span role={erreurs.repartition ? "alert" : undefined} className={`message-reste${rep.erreur ? " ko" : " ok"}`}>
                    {rep.message}
                  </span>
                </span>
                <b>{rep.montantAffecteEur === null ? "—" : eur(rep.montantAffecteEur)}</b>
              </div>
            </div>
          </section>

          <div className="pied-formulaire">
            <Link href={retour} className="annuler">Annuler</Link>
            <button type="button" className="enregistrer" onClick={() => enregistrer()} disabled={enCours} aria-busy={enCours}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
              {enCours ? "Enregistrement…" : modifier ? "Enregistrer les modifications" : "Enregistrer l'usage"}
            </button>
          </div>
        </>
      )}
    </main>
  );
}
