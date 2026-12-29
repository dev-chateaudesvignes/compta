"use client";
/**
 * Formulaire Nouvel / Modifier usage = sortie de stock (maquettes NouvelUsage / ModifierUsage.dc.html). Disponible à
 * la date, valeur au prix moyen pondéré glissant et usage par culture calculés à l'écran ; le serveur refait les
 * mêmes contrôles (src/lib/formulaires/usage.ts) avant d'écrire.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { memeCulture, reprendreParts, useChangementDeCampagne } from "@/components/changement-campagne";
import { useEnregistrement } from "@/components/envoi";
import { attrs, Bandeau, Entete, Fait, FlecheBas, MessageErreur, PartCulture, Pied } from "@/components/formulaire";
import { VoileMenu } from "@/components/MenuActions";
import { Neuf } from "@/components/Neuf";
import { QuestionCampagne, useQuestionCampagne } from "@/components/QuestionCampagne";
import type { CultureAchat } from "@/lib/calculs/achats";
import { euros, nombreFr, quantiteFr } from "@/lib/calculs/format";
import { produitsEnStock } from "@/lib/calculs/usages";
import { calculerUsage, type DonneesStock, type SaisieUsageBrute } from "@/lib/formulaires/usage";
import type { CampagneDuFormulaire } from "@/lib/donnees/campagnes";
import type { Recap } from "@/lib/formulaires/resultats";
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

export function FormulaireUsage(props: Props) {
  return <Neuf signature={JSON.stringify(props.initiale)} formulaire={Formulaire} props={props} />;
}

function Formulaire({ numero, campagne, campagnes, cultures, donnees, initiale, retour, enregistre }: Props & { enregistre: () => void }) {
  const router = useRouter();
  const modifier = numero !== undefined;
  const [s, setS] = useState<SaisieUsageBrute>(initiale);
  const { erreurs, bandeau, effacerErreurs, enCours, envoyer } = useEnregistrement<SaisieUsageBrute, ResultatUsage>();
  const [recap, setRecap] = useState<Recap | null>(null);
  const [recherche, setRecherche] = useState<string | null>(null);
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
    effacerErreurs();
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
    const controler = !confirme && qc.aPoser(s.date);
    envoyer({
      saisie: { ...s, saisies: Object.fromEntries(Object.entries(s.saisies).filter(([, v]) => v.trim() !== "")) },
      action: (saisie, essais) => enregistrerUsageAction({ numero, campagne: campagne.slug, controler, saisie, essais }),
      reussi: (r) => {
        enregistre();
        setRecap(r.recap);
        router.refresh(); // stock à jour pour « + Saisir un autre usage »
      },
      aConfirmer: () => qc.demander(s.date),
    });
  }

  function recommencer() {
    setRecap(null);
    setS({ ...initiale, stockProduitId: null, quantite: "", cochees: [], saisies: {} });
  }

  return (
    <main className="contenu formulaire formulaire-achat formulaire-usage">
      <QuestionCampagne qc={qc} chemin={modifier ? undefined : "/usages/nouvel"} enregistrer={() => enregistrer(true)} />
      {recherche !== null && <VoileMenu fermer={() => setRecherche(null)} />}
      <Entete titre={modifier ? "Modifier l'usage" : "Nouvel usage"} sousTitre={`Campagne ${campagne.nom}`} retour={retour} texteRetour="Retour aux usages" />

      {recap ? (
        <Fait titre={modifier ? "Usage modifié" : "Usage enregistré"} recap={recap}>
          {!modifier && (
            <button type="button" className="enregistrer" onClick={recommencer}>
              + Saisir un autre usage
            </button>
          )}
          <Link href={retour} className="enregistrer secondaire">Voir les usages</Link>
        </Fait>
      ) : (
        <>
          <Bandeau texte={bandeau} />

          <section aria-label="L'usage" className="cadre-usage">
            <div className="famille-produit">
              <div className="groupe">
                <label htmlFor="u-date" className="etiquette">Date</label>
                <input {...attrs("u-date", erreurs.date, "eu-date")} type="date" value={s.date} onChange={(e) => maj({ date: e.target.value })} />
                <MessageErreur id="eu-date" texte={erreurs.date} />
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
                  <FlecheBas />
                </button>
                <MessageErreur id="eu-produit" texte={erreurs.produit} />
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
                  <input {...attrs("u-quantite", erreurs.quantite, "eu-quantite")} type="text" inputMode="decimal" value={s.quantite} onChange={(e) => maj({ quantite: e.target.value })} />
                  <span className="unite">{unite || "—"}</span>
                </div>
                {sim && <span className="formule">Disponible : {quantiteFr(sim.disponibleQte)}{unite ? ` ${unite}` : ""}</span>}
                <MessageErreur id="eu-quantite" texte={erreurs.quantite} />
              </div>
              <div className="bloc-valeur">
                <span className="etiquette">Valeur de l&apos;usage</span>
                <b>{sim?.valeurEur != null ? euros(sim.valeurEur) : "—"}</b>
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
                  return (
                    <PartCulture
                      key={cu.syntheseId}
                      culture={cu}
                      cochee={p.cochee}
                      basculer={() => maj({ cochees: p.cochee ? s.cochees.filter((x) => x !== cu.syntheseId) : [...s.cochees, cu.syntheseId], saisies: {} })}
                      valeur={s.saisies[cu.syntheseId]}
                      proposee={p.proposee === null ? "" : s.mode === "pct" ? nombreFr(p.proposee, 0) : quantiteFr(p.proposee)}
                      unite={s.mode === "pct" ? "%" : unite}
                      montant={p.montantEur === null ? "—" : euros(p.montantEur)}
                      changer={(v) => maj({ saisies: { ...s.saisies, [cu.syntheseId]: v } })}
                    />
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
                <b>{rep.montantAffecteEur === null ? "—" : euros(rep.montantAffecteEur)}</b>
              </div>
            </div>
          </section>

          <Pied retour={retour} enCours={enCours} enregistrer={() => enregistrer()} libelle={modifier ? "Enregistrer les modifications" : "Enregistrer l'usage"} />
        </>
      )}
    </main>
  );
}
