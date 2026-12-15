"use client";
/**
 * Formulaire Nouveau / Modifier champ (maquettes NouveauChamp / ModifierChamp.dc.html), pour la campagne affichée
 * seulement (Nardis, 14/12 : pas de cases « Campagnes »). Parcelles facultatives ; surface PAC proposée en gris =
 * somme des parts des parcelles choisies.
 */
import { useState, useTransition } from "react";
import { appeler } from "@/components/envoi";
import { Neuf } from "@/components/Neuf";
import {
  optionsParcelles,
  parcellesChoisies,
  surfaceProposee,
  type CaseChamp,
  type ChampCalc,
  type ParcelleCalc,
} from "@/lib/calculs/admin";
import { enregistrerChampAction, type ResultatFormulaire } from "../actions";
import { attrs, Bandeau, Case, Entete, Fait, Pied } from "./communs";

export type SaisieChampForm = { nom: string; parcelles: string[]; surfacePac: string };

type Props = {
  id?: string;
  campagne: { id: string; slug: string; nom: string };
  parcelles: ParcelleCalc[];
  champs: ChampCalc[];
  initiale: SaisieChampForm;
  retour: string;
};

const texteHa = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 4 });

export function FormulaireChamp(props: Props) {
  return <Neuf signature={JSON.stringify(props.initiale)} formulaire={Formulaire} props={props} />;
}

function Formulaire({ id, campagne, parcelles, champs, initiale, retour, enregistre }: Props & { enregistre: () => void }) {
  const modifier = id !== undefined;
  const [s, setS] = useState<SaisieChampForm>(initiale);
  const [recherche, setRecherche] = useState<string | null>(null);
  const [erreurs, setErreurs] = useState<Partial<Record<CaseChamp, string>>>({});
  const [bandeau, setBandeau] = useState<string | null>(null);
  const [recap, setRecap] = useState<{ k: string; v: string }[] | null>(null);
  const [enCours, demarrer] = useTransition();

  const ctx = { parcelles, champs, campagneId: campagne.id, champId: id };
  const choisies = parcellesChoisies(ctx, s.parcelles);
  const proposee = surfaceProposee(ctx, s.parcelles);
  const options = recherche === null ? [] : optionsParcelles(ctx, s.parcelles, recherche);

  function enregistrer() {
    if (enCours) return;
    demarrer(async () => {
      const r = await appeler<ResultatFormulaire<CaseChamp>>(
        () => enregistrerChampAction({ id, campagne: campagne.slug, saisie: s }),
        (message) => ({ ok: false, erreurs: {}, bandeau: message }),
      );
      if (r.ok) {
        enregistre();
        setRecap(r.recap);
        setErreurs({});
        setBandeau(null);
      } else {
        setErreurs(r.erreurs);
        setBandeau(r.bandeau);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  return (
    <main className="contenu formulaire formulaire-achat formulaire-usage formulaire-admin">
      {recherche !== null && <button type="button" tabIndex={-1} aria-label="Fermer le menu" className="voile-menu" onClick={() => setRecherche(null)} />}
      <Entete titre={modifier ? "Modifier le champ" : "Nouveau champ"} sousTitre={`Campagne ${campagne.nom}`} retour={retour} />
      {recap ? (
        <Fait
          titre={modifier ? "Champ modifié" : "Champ enregistré"}
          recap={recap}
          retour={retour}
          encore={
            modifier
              ? undefined
              : {
                  libelle: "+ Saisir un autre champ",
                  action: () => {
                    setRecap(null);
                    setS({ nom: "", parcelles: [], surfacePac: "" });
                  },
                }
          }
        />
      ) : (
        <>
          <Bandeau texte={bandeau} />
          <section aria-label="Le champ" className="cadre-usage">
            <Case id="c-nom" libelle="Nom du champ" erreur={erreurs.nom}>
              <input {...attrs("c-nom", erreurs.nom)} type="text" value={s.nom} onChange={(e) => setS({ ...s, nom: e.target.value })} />
            </Case>

            <div className="groupe choix-produit">
              <span className="etiquette" id="c-lab-parcelles">
                Parcelles <span className="facultatif petit">(facultatif)</span>
              </span>
              <div className="parcelles-choisies">
                {choisies.map((p) => (
                  <span key={p.id} className="etiquette-parcelle">
                    {p.libelle}
                    <button type="button" aria-label={`Retirer ${p.section}`} onClick={() => setS({ ...s, parcelles: s.parcelles.filter((x) => x !== p.id) })}>
                      ✕
                    </button>
                  </span>
                ))}
                <button type="button" className="bouton-ajouter-parcelle" aria-haspopup="listbox" aria-expanded={recherche !== null} onClick={() => setRecherche(recherche === null ? "" : null)}>
                  + Ajouter une parcelle
                </button>
              </div>
              {recherche !== null && (
                <div className="menu-produits">
                  <label htmlFor="c-recherche" className="sr-only">Rechercher une parcelle</label>
                  <input
                    id="c-recherche"
                    className="saisie fin"
                    type="search"
                    placeholder="Rechercher (section ou lieu-dit)…"
                    autoFocus
                    value={recherche}
                    onChange={(e) => setRecherche(e.target.value)}
                  />
                  <div role="listbox" aria-label="Parcelles" className="liste-produits">
                    {options.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        className="option-produit option-stock"
                        onClick={() => {
                          setS({ ...s, parcelles: [...s.parcelles, o.id] });
                          setRecherche(null);
                        }}
                      >
                        <span>
                          <b>{o.section}</b> <span className="famille-option">{o.lieuDit} {o.deja}</span>
                        </span>
                        <span className="dispo-option">{o.surfacePac} ha</span>
                      </button>
                    ))}
                    {!options.length && <p className="aucun-produit">Aucune parcelle ne correspond.</p>}
                  </div>
                </div>
              )}
            </div>

            <div className="deux-colonnes">
              <Case id="c-pac" libelle="Surface PAC" erreur={erreurs.surfacePac} unite="ha">
                <input
                  {...attrs("c-pac", erreurs.surfacePac)}
                  type="text"
                  inputMode="decimal"
                  value={s.surfacePac}
                  placeholder={proposee === null ? "" : texteHa(proposee)}
                  onChange={(e) => setS({ ...s, surfacePac: e.target.value })}
                />
              </Case>
            </div>
          </section>
          <Pied retour={retour} enCours={enCours} enregistrer={enregistrer} libelle={modifier ? "Enregistrer les modifications" : "Enregistrer le champ"} />
        </>
      )}
    </main>
  );
}
