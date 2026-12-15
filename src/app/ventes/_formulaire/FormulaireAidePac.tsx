"use client";
/**
 * Formulaire Nouvelle / Modifier l'aide PAC (maquettes NouvelleAidePAC / ModifierAidePAC.dc.html) :
 * montant réparti au prorata des surfaces (valeurs grises), parts modifiables, « Reste à répartir » à 0.
 * Répartition : `repartirAidePac` (src/lib/calculs/ventes.ts), refaite par le serveur avant d'écrire.
 */
import Link from "next/link";
import { useState, useTransition } from "react";
import { memeCulture, reprendreParts, useChangementDeCampagne } from "@/components/changement-campagne";
import { appeler, useEssais } from "@/components/envoi";
import { Neuf } from "@/components/Neuf";
import { nombreFr } from "@/lib/calculs/format";
import { lireNombreFr } from "@/lib/calculs/livraisons";
import { repartirAidePac } from "@/lib/calculs/ventes";
import type { ErreursAidePac } from "@/lib/formulaires/vente";
import { enregistrerAidePacAction, supprimerAidePacAction, type ResultatAidePac, type ResultatSuppression } from "../actions";

export type CultureAideVue = { syntheseId: string; nom: string; couleur: string; surfaceHa: number | null };

type Props = {
  /** Absent = nouvelle aide. */
  numero?: string;
  campagne: { slug: string; nom: string };
  cultures: CultureAideVue[];
  initiale: { date: string; montantEur: string; parts: Record<string, string> };
  retour: string;
};

export function FormulaireAidePac(props: Props) {
  return <Neuf signature={JSON.stringify(props.initiale)} formulaire={Formulaire} props={props} />;
}

function Formulaire({ numero, campagne, cultures, initiale, retour, enregistre }: Props & { enregistre: () => void }) {
  const modifier = numero !== undefined;
  const [date, setDate] = useState(initiale.date);
  const [montant, setMontant] = useState(initiale.montantEur);
  const [parts, setParts] = useState<Record<string, string>>(initiale.parts);
  const [erreurs, setErreurs] = useState<ErreursAidePac>({});
  const [bandeau, setBandeau] = useState<string | null>(null);
  const [fait, setFait] = useState<{ titre: string; recap: { k: string; v: string }[] } | null>(null);
  const [demandeSuppression, setDemandeSuppression] = useState(false);
  const [enCours, demarrer] = useTransition();
  const essais = useEssais<{ date: string; montantEur: string; parts: Record<string, string> }>();
  useChangementDeCampagne(campagne.slug, cultures, (avant) => {
    setParts((p) => reprendreParts(p, memeCulture(avant, cultures)));
    setErreurs({});
    setBandeau(null);
  });

  const m = lireNombreFr(montant);
  const saisies = Object.fromEntries(cultures.map((c) => [c.syntheseId, lireNombreFr(parts[c.syntheseId])]));
  const r = repartirAidePac({ montantEur: m, cultures, saisies });
  const eur = (x: number) => `${nombreFr(x, 2)} €`;
  const resteOk = r.resteEur === 0;

  function enregistrer() {
    if (enCours) return;
    demarrer(async () => {
      const debut = Date.now();
      const saisie = { date, montantEur: montant, parts };
      const res = await appeler<ResultatAidePac>(
        () => enregistrerAidePacAction({ numero, campagne: campagne.slug, saisie, essais: essais.joindre() }),
        (message) => ({ ok: false, erreurs: {}, bandeau: message, incertain: true }),
      );
      essais.noter(saisie, debut, res);
      if (res.ok) {
        enregistre();
        setFait({ titre: modifier ? "Aide PAC modifiée" : "Aide PAC enregistrée", recap: res.recap });
        setErreurs({});
        setBandeau(null);
      } else {
        setErreurs(res.erreurs);
        setBandeau(res.bandeau);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  function supprimer() {
    if (enCours || !numero) return;
    demarrer(async () => {
      const res = await appeler<ResultatSuppression>(() => supprimerAidePacAction(numero), (message) => ({ ok: false, message }));
      if (res.ok) {
        enregistre();
        setFait({ titre: "Aide PAC supprimée", recap: [{ k: "Montant", v: m === null ? "—" : eur(m) }] });
      } else {
        setDemandeSuppression(false);
        setBandeau(res.message);
      }
    });
  }

  return (
    <main className="contenu formulaire">
      <div className="entete-formulaire">
        <div>
          <h1>{modifier ? "Modifier l'aide PAC" : "Nouvelle aide PAC"}</h1>
          <p className="campagne-formulaire">Campagne {campagne.nom}</p>
        </div>
        <Link href={retour} className="annuler">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          Retour aux ventes
        </Link>
      </div>

      {fait ? (
        <div className="fait">
          <div className="rond-fait">
            <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
          </div>
          <h2 role="status">{fait.titre}</h2>
          <dl className="recap">
            {fait.recap.map((x) => (
              <div key={x.k}>
                <dt>{x.k}</dt>
                <dd>{x.v}</dd>
              </div>
            ))}
          </dl>
          <div className="boutons-fait">
            <Link href={retour} className="enregistrer secondaire">Voir les ventes</Link>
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

          <section aria-label="L'aide PAC" className="cadre-formulaire etroit" style={{ borderColor: "#15803D" }}>
            <div className="deux-colonnes">
              <div className="groupe">
                <label htmlFor="f-date" className="etiquette">
                  Date <span className="facultatif">(facultatif)</span>
                </label>
                <input
                  id="f-date"
                  className={`saisie${erreurs.date ? " en-erreur" : ""}`}
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  aria-invalid={!!erreurs.date}
                />
                {erreurs.date && <span role="alert" className="message-erreur">{erreurs.date}</span>}
              </div>
              <div className="groupe">
                <label htmlFor="f-montant" className="etiquette">Montant de l&apos;aide</label>
                <div className="saisie-unite">
                  <input
                    id="f-montant"
                    className={`saisie${erreurs.montantEur ? " en-erreur" : ""}`}
                    type="text"
                    inputMode="decimal"
                    value={montant}
                    onChange={(e) => setMontant(e.target.value)}
                    aria-invalid={!!erreurs.montantEur}
                    aria-describedby={erreurs.montantEur ? "e-montant" : undefined}
                  />
                  <span className="unite">€</span>
                </div>
                {erreurs.montantEur && <span id="e-montant" role="alert" className="message-erreur">{erreurs.montantEur}</span>}
              </div>
            </div>

            <div className="groupe">
              <div className="titre-repartition">
                <h2>Répartition par culture</h2>
                {r.aDesSaisies && (
                  <button type="button" className="bouton-recalculer" onClick={() => setParts({})}>
                    Recalculer selon les surfaces
                  </button>
                )}
              </div>
              <table className="tableau-repartition">
                <thead>
                  <tr>
                    <th scope="col">Culture</th>
                    <th scope="col" className="nb">Surface PAC (ha)</th>
                    <th scope="col" className="nb">Part</th>
                    <th scope="col" className="nb">Montant (€)</th>
                  </tr>
                </thead>
                <tbody>
                  {cultures.map((c, i) => {
                    const p = r.parts[i];
                    const err = erreurs.parts?.[c.syntheseId];
                    return (
                      <tr key={c.syntheseId}>
                        <td className="b">
                          <span className="nom-culture"><span className="pastille-culture" style={{ background: c.couleur }} />{c.nom}</span>
                        </td>
                        <td className="nb">{c.surfaceHa === null ? "à vérifier" : nombreFr(c.surfaceHa, 2)}</td>
                        <td className="nb">{p.pct === null ? "—" : `${nombreFr(p.pct, 1)} %`}</td>
                        <td className="nb">
                          <input
                            aria-label={`Montant ${c.nom}`}
                            className={`saisie part${err ? " en-erreur" : ""}`}
                            type="text"
                            inputMode="decimal"
                            value={parts[c.syntheseId] ?? ""}
                            placeholder={p.proposeeEur === null ? undefined : nombreFr(p.proposeeEur, 2)}
                            onChange={(e) => setParts((x) => ({ ...x, [c.syntheseId]: e.target.value }))}
                            aria-invalid={!!err}
                          />
                          {err && <span role="alert" className="message-erreur">{err}</span>}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="total">
                    <td>Total</td>
                    <td className="nb">{nombreFr(r.surfaceTotaleHa, 2)}</td>
                    <td />
                    <td className="nb">{nombreFr(r.totalEur, 2)}</td>
                  </tr>
                </tbody>
              </table>
              <span className="formule">Montants proposés au prorata des surfaces de la campagne</span>
              <div className={`reste${resteOk ? " ok" : " ko"}${erreurs.reste ? " en-erreur" : ""}`}>
                <span>Reste à répartir</span>
                <b>{eur(r.resteEur)}</b>
              </div>
            </div>
          </section>

          {demandeSuppression && (
            <div className="confirmer-dedans etroit" role="alertdialog" aria-label="Supprimer cette aide PAC">
              <span>Supprimer cette aide PAC ({m === null ? "—" : eur(m)}) ? Cette action est définitive.</span>
              <button type="button" className="bouton-supprimer petit" onClick={supprimer} disabled={enCours}>
                {enCours ? "Suppression…" : "Oui, supprimer"}
              </button>
              <button type="button" className="bouton-fermer petit" onClick={() => setDemandeSuppression(false)} disabled={enCours} autoFocus>
                Non, garder
              </button>
            </div>
          )}

          <div className="pied-formulaire etroit">
            <span className="pied-gauche">
              <Link href={retour} className="annuler">Annuler</Link>
              {modifier && (
                <button type="button" className="bouton-supprimer-aide" onClick={() => setDemandeSuppression(true)}>
                  Supprimer cette aide
                </button>
              )}
            </span>
            <button type="button" className="enregistrer" onClick={enregistrer} disabled={enCours} aria-busy={enCours}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
              {enCours ? "Enregistrement…" : modifier ? "Enregistrer les modifications" : "Enregistrer l'aide PAC"}
            </button>
          </div>
        </>
      )}
    </main>
  );
}
