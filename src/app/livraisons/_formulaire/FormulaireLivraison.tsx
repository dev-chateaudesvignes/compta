"use client";
/**
 * Formulaire Nouvelle / Modifier livraison (maquettes NouvelleLivraison / ModifierLivraison.dc.html).
 * Valeurs proposées en gris (placeholder) : poids net, poids calibré, orgettes. Les contrôles sont faits
 * par le serveur (src/lib/formulaires/livraison.ts) : rien n'est écrit tant qu'il reste une case en rouge.
 */
import Link from "next/link";
import { useState } from "react";
import { useChangementDeCampagne } from "@/components/changement-campagne";
import { useEnregistrement } from "@/components/envoi";
import { attrs, Bandeau, BoutonCulture, Entete, Fait, MessageErreur, Pied } from "@/components/formulaire";
import { Neuf } from "@/components/Neuf";
import { CHAMPS_LIVRAISON, champsDuFormulaire, lireNombreFr, preremplir, recalculerSaisie, type CleChampLivraison } from "@/lib/calculs/livraisons";
import { nombreFr } from "@/lib/calculs/format";
import type { Recap } from "@/lib/formulaires/resultats";
import { enregistrerLivraison, type ResultatEnregistrement } from "../actions";

export type CultureFormulaire = {
  cultureId: string;
  nom: string;
  couleur: string;
  mesuresDeLivraison: readonly string[];
  options: { valeur: string; libelle: string }[];
};

type Props = {
  /** Absent = nouvelle livraison. */
  id?: string;
  campagne: { slug: string; nom: string };
  cultures: CultureFormulaire[];
  initiale: Record<string, string>;
  /** Liens « Retour aux livraisons » / « Voir les livraisons » : onglet de chaque culture, sinon `retour`. */
  retours: Record<string, string>;
  retour: string;
};

const FORMULES: Partial<Record<CleChampLivraison, string>> = {
  poidsNetKg: "= poids brut × (1 − impuretés)",
  poidsCalibreKg: "= poids net × calibrage",
  orgettesKg: "= poids net − poids calibré",
};

export function FormulaireLivraison(props: Props) {
  return <Neuf signature={JSON.stringify(props.initiale)} formulaire={Formulaire} props={props} />;
}

function Formulaire({ id, campagne, cultures, initiale, retours, retour, enregistre }: Props & { enregistre: () => void }) {
  const modifier = id !== undefined;
  const [saisie, setSaisie] = useState<Record<string, string>>(initiale);
  /** Cases retapées depuis l'ouverture : le calcul ne les remplace plus. */
  const [retapees, setRetapees] = useState<ReadonlySet<string>>(new Set());
  const { erreurs, bandeau, effacerErreurs, enCours, envoyer } = useEnregistrement<Record<string, string>, ResultatEnregistrement>();
  const [recap, setRecap] = useState<Recap | null>(null);
  // Les champs proposés sont ceux de la campagne.
  useChangementDeCampagne(campagne.slug, null, () => {
    setSaisie((s) => ({ ...s, assolementId: "", cultureId: cultures.some((c) => c.cultureId === s.cultureId) ? s.cultureId : (initiale.cultureId ?? "") }));
    effacerErreurs();
  });

  const culture = cultures.find((c) => c.cultureId === saisie.cultureId);
  const champs = culture ? champsDuFormulaire(culture.mesuresDeLivraison).filter((k) => k !== "observations") : [];
  const n = (k: string) => lireNombreFr(saisie[k]);
  const { proposees } = preremplir({
    poidsBrutKg: n("poidsBrutKg"),
    impuretesPct: n("impuretesPct"),
    poidsNetKg: n("poidsNetKg"),
    calibragePct: n("calibragePct"),
    poidsCalibreKg: n("poidsCalibreKg"),
    orgettesKg: n("orgettesKg"),
  });

  const changer = (k: string, v: string) => {
    const r = new Set(retapees).add(k);
    setRetapees(r);
    setSaisie((s) => (modifier ? recalculerSaisie(initiale, { ...s, [k]: v }, r) : { ...s, [k]: v }));
  };
  const choisirCulture = (cultureId: string) => setSaisie((s) => ({ ...s, cultureId, assolementId: "" }));

  function enregistrer() {
    envoyer({
      saisie,
      action: (envoyee, essais) => enregistrerLivraison({ id, campagne: campagne.slug, saisie: envoyee, essais }),
      reussi: (r) => {
        enregistre();
        setRecap(r.recap);
      },
    });
  }

  function encore() {
    setRecap(null);
    setSaisie({ cultureId: saisie.cultureId, assolementId: "", date: initiale.date ?? "" });
  }

  const lienRetour = retours[saisie.cultureId ?? ""] ?? retour;

  return (
    <main className="contenu formulaire">
      <Entete titre={modifier ? "Modifier la livraison" : "Nouvelle livraison"} sousTitre={`Campagne ${campagne.nom}`} retour={lienRetour} texteRetour="Retour aux livraisons" />

      {recap ? (
        <Fait titre={modifier ? "Livraison modifiée" : "Livraison enregistrée"} recap={recap}>
          {!modifier && (
            <button type="button" className="enregistrer" onClick={encore}>
              + Saisir une autre livraison
            </button>
          )}
          <Link href={lienRetour} className="enregistrer secondaire">Voir les livraisons</Link>
        </Fait>
      ) : (
        <>
          <Bandeau texte={bandeau} />

          <section aria-label="La livraison" className="cadre-formulaire" style={{ borderColor: culture?.couleur ?? "#C9CEC6" }}>
            <div className="groupe">
              <span id="lab-cult" className="etiquette">Culture</span>
              <div role="group" aria-labelledby="lab-cult" className="choix-cultures">
                {cultures.map((c) => (
                  <BoutonCulture key={c.cultureId} culture={c} choisie={c.cultureId === saisie.cultureId} choisir={() => choisirCulture(c.cultureId)} />
                ))}
              </div>
              <MessageErreur texte={erreurs.cultureId} />
            </div>

            {culture && (
              <>
                <div className="groupe champ-liste">
                  <label htmlFor="f-champ" className="etiquette">
                    Champ <span className="facultatif">(facultatif)</span>
                  </label>
                  <select
                    id="f-champ"
                    className={`saisie${erreurs.assolementId ? " en-erreur" : ""}`}
                    value={saisie.assolementId ?? ""}
                    onChange={(e) => changer("assolementId", e.target.value)}
                    aria-invalid={!!erreurs.assolementId}
                  >
                    {culture.options.map((o) => (
                      <option key={o.valeur} value={o.valeur}>{o.libelle}</option>
                    ))}
                  </select>
                  <MessageErreur texte={erreurs.assolementId} />
                </div>

                <div className="grille-champs">
                  {champs.map((k) => {
                    const d = CHAMPS_LIVRAISON[k];
                    const erreur = erreurs[k];
                    const propose = k in FORMULES ? proposees[k as keyof typeof proposees] : null;
                    const texte = k === "date" || k === "numeroBl" || k === "variete";
                    return (
                      <div key={k} className="groupe">
                        <label htmlFor={`f-${k}`} className="etiquette">{d.libelle}</label>
                        <div className="saisie-unite">
                          <input
                            {...attrs(`f-${k}`, erreur, `e-${k}`)}
                            type={k === "date" ? "date" : "text"}
                            inputMode={k === "numeroBl" ? "numeric" : texte ? undefined : "decimal"}
                            value={saisie[k] ?? ""}
                            placeholder={propose !== null && propose !== undefined ? nombreFr(propose, 0) : undefined}
                            onChange={(e) => changer(k, e.target.value)}
                          />
                          {d.unite && <span className="unite">{d.unite}</span>}
                        </div>
                        {FORMULES[k] && <span className="formule">{FORMULES[k]}</span>}
                        <MessageErreur id={`e-${k}`} texte={erreur} />
                      </div>
                    );
                  })}
                </div>

                <div className="groupe">
                  <label htmlFor="f-observations" className="etiquette">Observations</label>
                  <textarea
                    id="f-observations"
                    className="saisie observations"
                    rows={2}
                    value={saisie.observations ?? ""}
                    onChange={(e) => changer("observations", e.target.value)}
                  />
                </div>
              </>
            )}
          </section>

          <Pied retour={lienRetour} enCours={enCours} inactif={!culture} enregistrer={enregistrer} libelle={modifier ? "Enregistrer les modifications" : "Enregistrer la livraison"} />
        </>
      )}
    </main>
  );
}
