"use client";
/**
 * Formulaire Nouvelle / Modifier vente (maquettes NouvelleVente / ModifierVente.dc.html).
 * Montant net et prix moyen calculés à l'écran ; contrôles faits par le serveur (src/lib/formulaires/vente.ts).
 */
import Link from "next/link";
import { useState } from "react";
import { memeCulture, useChangementDeCampagne } from "@/components/changement-campagne";
import { useEnregistrement } from "@/components/envoi";
import { attrs, Bandeau, BoutonCulture, Case, Coche, Entete, Fait, MessageErreur, Pied } from "@/components/formulaire";
import { Neuf } from "@/components/Neuf";
import { euros, nombreFr } from "@/lib/calculs/format";
import { lireNombreFr } from "@/lib/calculs/livraisons";
import { montantNetVente, prixMoyenVente, TYPES_FORMULAIRE_VENTE } from "@/lib/calculs/ventes";
import type { Recap } from "@/lib/formulaires/resultats";
import { enregistrerVente, type ResultatVente } from "../actions";
import type { CultureVenteVue } from "./cultures";

type Props = {
  id?: string;
  campagne: { slug: string; nom: string };
  cultures: CultureVenteVue[];
  initiale: Record<string, string>;
  /** Lien de retour par ligne Synthèse (onglet de la culture), sinon `retour`. */
  retours: Record<string, string>;
  retour: string;
};

export function FormulaireVente(props: Props) {
  return <Neuf signature={JSON.stringify(props.initiale)} formulaire={Formulaire} props={props} />;
}

function Formulaire({ id, campagne, cultures, initiale, retours, retour, enregistre }: Props & { enregistre: () => void }) {
  const modifier = id !== undefined;
  const [s, setS] = useState<Record<string, string>>(initiale);
  const { erreurs, bandeau, effacerErreurs, enCours, envoyer } = useEnregistrement<Record<string, string>, ResultatVente>();
  const [recap, setRecap] = useState<Recap | null>(null);
  useChangementDeCampagne(campagne.slug, cultures, (avant) => {
    const trouver = memeCulture(avant, cultures);
    setS((x) => ({ ...x, syntheseId: trouver(x.syntheseId ?? "") ?? initiale.syntheseId ?? "" }));
    effacerErreurs();
  });

  const grain = s.type === "Vente de grain";
  const culture = cultures.find((c) => c.syntheseId === s.syntheseId);
  const n = (k: string) => lireNombreFr(s[k]);
  const net = montantNetVente(n("montantBrutEur"), n("taxesEur"), n("cotisationsEur"));
  const prix = grain ? prixMoyenVente(net, n("quantiteT")) : null;
  const lienRetour = retours[s.syntheseId ?? ""] ?? retour;

  const changer = (k: string, v: string) => setS((x) => ({ ...x, [k]: v }));
  const choisirType = (type: string) =>
    setS((x) => {
      const c = cultures.find((y) => y.syntheseId === x.syntheseId);
      // Vente de grain : la Jachère n'est pas possible, on repasse sur la première culture qui se livre.
      const syntheseId = type === "Vente de grain" && c && !c.seLivre ? (cultures.find((y) => y.seLivre)?.syntheseId ?? "") : x.syntheseId;
      return { ...x, type, syntheseId };
    });

  function enregistrer() {
    envoyer({
      saisie: s,
      action: (saisie, essais) => enregistrerVente({ id, campagne: campagne.slug, saisie, essais }),
      reussi: (r) => {
        enregistre();
        setRecap(r.recap);
      },
    });
  }

  const champ = (k: "quantiteT" | "montantBrutEur" | "taxesEur" | "cotisationsEur", libelle: string, unite: string, facultatif = false) => (
    <Case id={`f-${k}`} idErreur={`e-${k}`} libelle={libelle} erreur={erreurs[k]} facultatif={facultatif} unite={unite}>
      <input {...attrs(`f-${k}`, erreurs[k], `e-${k}`)} type="text" inputMode="decimal" value={s[k] ?? ""} onChange={(e) => changer(k, e.target.value)} />
    </Case>
  );

  return (
    <main className="contenu formulaire">
      <Entete titre={modifier ? "Modifier la vente" : "Nouvelle vente"} sousTitre={`Campagne ${campagne.nom}`} retour={lienRetour} texteRetour="Retour aux ventes" />

      {recap ? (
        <Fait titre={modifier ? "Vente modifiée" : "Vente enregistrée"} recap={recap}>
          {!modifier && (
            <button
              type="button"
              className="enregistrer"
              onClick={() => {
                setRecap(null);
                setS({ type: s.type, syntheseId: s.syntheseId, date: initiale.date ?? "" });
              }}
            >
              + Saisir une autre vente
            </button>
          )}
          <Link href={lienRetour} className="enregistrer secondaire">Voir les ventes</Link>
        </Fait>
      ) : (
        <>
          <Bandeau texte={bandeau} />

          <section aria-label="La vente" className="cadre-formulaire etroit" style={{ borderColor: culture?.couleur ?? "#C9CEC6" }}>
            <div className="groupe">
              <span id="lab-type" className="etiquette">Que vendez-vous ?</span>
              <div role="radiogroup" aria-labelledby="lab-type" className="choix-types">
                {TYPES_FORMULAIRE_VENTE.map((t) => {
                  const on = s.type === t;
                  return (
                    <button key={t} type="button" role="radio" aria-checked={on} className={`bouton-culture bouton-type${on ? " choisi" : ""}`} onClick={() => choisirType(t)}>
                      <span className="case-type">{on && <Coche taille={20} />}</span>
                      {t}
                    </button>
                  );
                })}
              </div>
              <MessageErreur texte={erreurs.type} />
            </div>

            <div className="groupe date-courte">
              <label htmlFor="f-date" className="etiquette">Date</label>
              <input {...attrs("f-date", erreurs.date, "e-date")} type="date" value={s.date ?? ""} onChange={(e) => changer("date", e.target.value)} />
              <MessageErreur id="e-date" texte={erreurs.date} />
            </div>

            <div className="groupe">
              <span id="lab-cult" className="etiquette">Culture</span>
              <div role="group" aria-labelledby="lab-cult" className="choix-cultures cinq">
                {cultures.map((c) => (
                  <BoutonCulture
                    key={c.syntheseId}
                    culture={c}
                    choisie={c.syntheseId === s.syntheseId}
                    desactivee={grain && !c.seLivre}
                    choisir={() => changer("syntheseId", c.syntheseId)}
                  />
                ))}
              </div>
              <MessageErreur texte={erreurs.syntheseId} />
            </div>

            <div className="deux-colonnes">
              {grain && champ("quantiteT", "Quantité nette", "t")}
              {champ("montantBrutEur", "Montant brut", "€")}
            </div>
            <div className="deux-colonnes">
              {champ("taxesEur", "Taxes", "€", true)}
              {champ("cotisationsEur", "Cotisations", "€", true)}
            </div>

            <div className="bloc-net">
              <span className="colonne">
                <span className="ligne-net">
                  <span className="etiquette">Montant net</span>
                  <b>{net === null ? "—" : euros(net)}</b>
                </span>
                <span className="formule">= montant brut − taxes − cotisations</span>
              </span>
              {grain && (
                <span className="colonne droite">
                  <span>Prix moyen : <b>{prix === null ? "—" : `${nombreFr(prix, 2)} €/t`}</b></span>
                  <span className="formule">= montant net ÷ quantité nette</span>
                </span>
              )}
            </div>
          </section>

          <Pied etroit retour={lienRetour} enCours={enCours} enregistrer={enregistrer} libelle={modifier ? "Enregistrer les modifications" : "Enregistrer la vente"} />
        </>
      )}
    </main>
  );
}
