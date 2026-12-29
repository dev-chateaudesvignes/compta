"use client";
/**
 * Formulaire Nouvelle / Modifier l'aide PAC (maquettes NouvelleAidePAC / ModifierAidePAC.dc.html) :
 * montant réparti au prorata des surfaces (valeurs grises), parts modifiables, « Reste à répartir » à 0.
 * Répartition : `repartirAidePac` (src/lib/calculs/ventes.ts), refaite par le serveur avant d'écrire.
 */
import Link from "next/link";
import { useState } from "react";
import { memeCulture, reprendreParts, useChangementDeCampagne } from "@/components/changement-campagne";
import { appeler, useEnregistrement } from "@/components/envoi";
import { attrs, Bandeau, BoutonEnregistrer, Case, Entete, Fait, MessageErreur } from "@/components/formulaire";
import { Neuf } from "@/components/Neuf";
import { euros, nombreFr } from "@/lib/calculs/format";
import { lireNombreFr } from "@/lib/calculs/livraisons";
import { repartirAidePac } from "@/lib/calculs/ventes";
import type { Recap, ResultatSimple } from "@/lib/formulaires/resultats";
import { enregistrerAidePacAction, supprimerAidePacAction, type ResultatAidePac } from "../actions";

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
  const { erreurs, bandeau, effacerErreurs, enCours, envoyer, setBandeau, demarrer } = useEnregistrement<{ date: string; montantEur: string; parts: Record<string, string> }, ResultatAidePac>();
  const [fait, setFait] = useState<{ titre: string; recap: Recap } | null>(null);
  const [demandeSuppression, setDemandeSuppression] = useState(false);
  useChangementDeCampagne(campagne.slug, cultures, (avant) => {
    setParts((p) => reprendreParts(p, memeCulture(avant, cultures)));
    effacerErreurs();
  });

  const m = lireNombreFr(montant);
  const saisies = Object.fromEntries(cultures.map((c) => [c.syntheseId, lireNombreFr(parts[c.syntheseId])]));
  const r = repartirAidePac({ montantEur: m, cultures, saisies });
  const resteOk = r.resteEur === 0;

  function enregistrer() {
    envoyer({
      saisie: { date, montantEur: montant, parts },
      action: (saisie, essais) => enregistrerAidePacAction({ numero, campagne: campagne.slug, saisie, essais }),
      reussi: (res) => {
        enregistre();
        setFait({ titre: modifier ? "Aide PAC modifiée" : "Aide PAC enregistrée", recap: res.recap });
      },
    });
  }

  function supprimer() {
    if (enCours || !numero) return;
    demarrer(async () => {
      const res = await appeler<ResultatSimple>(() => supprimerAidePacAction(numero), (message) => ({ ok: false, message }));
      if (res.ok) {
        enregistre();
        setFait({ titre: "Aide PAC supprimée", recap: [{ k: "Montant", v: m === null ? "—" : euros(m) }] });
      } else {
        setDemandeSuppression(false);
        setBandeau(res.message);
      }
    });
  }

  return (
    <main className="contenu formulaire">
      <Entete titre={modifier ? "Modifier l'aide PAC" : "Nouvelle aide PAC"} sousTitre={`Campagne ${campagne.nom}`} retour={retour} texteRetour="Retour aux ventes" />

      {fait ? (
        <Fait titre={fait.titre} recap={fait.recap}>
          <Link href={retour} className="enregistrer secondaire">Voir les ventes</Link>
        </Fait>
      ) : (
        <>
          <Bandeau texte={bandeau} />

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
                <MessageErreur texte={erreurs.date} />
              </div>
              <Case id="f-montant" idErreur="e-montant" libelle="Montant de l'aide" erreur={erreurs.montantEur} unite="€">
                <input {...attrs("f-montant", erreurs.montantEur, "e-montant")} type="text" inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} />
              </Case>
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
                          <MessageErreur texte={err} />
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
                <b>{euros(r.resteEur)}</b>
              </div>
            </div>
          </section>

          {demandeSuppression && (
            <div className="confirmer-dedans etroit" role="alertdialog" aria-label="Supprimer cette aide PAC">
              <span>Supprimer cette aide PAC ({m === null ? "—" : euros(m)}) ? Cette action est définitive.</span>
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
            <BoutonEnregistrer enCours={enCours} enregistrer={enregistrer} libelle={modifier ? "Enregistrer les modifications" : "Enregistrer l'aide PAC"} />
          </div>
        </>
      )}
    </main>
  );
}
