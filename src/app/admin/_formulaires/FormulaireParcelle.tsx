"use client";
/** Formulaire Nouvelle / Modifier parcelle (maquettes NouvelleParcelle / ModifierParcelle.dc.html). */
import Link from "next/link";
import { useState } from "react";
import { useEnregistrement } from "@/components/envoi";
import { attrs, Bandeau, Case, Entete, Fait, Pied } from "@/components/formulaire";
import { Neuf } from "@/components/Neuf";
import type { CaseParcelle, SaisieParcelle } from "@/lib/calculs/admin";
import type { Recap } from "@/lib/formulaires/resultats";
import { enregistrerParcelleAction, type ResultatFormulaire } from "../actions";

type Props = {
  id?: string;
  initiale: SaisieParcelle;
  options: { lieuxDits: string[]; communes: string[] };
  retour: string;
};

export function FormulaireParcelle(props: Props) {
  return <Neuf signature={JSON.stringify(props.initiale)} formulaire={Formulaire} props={props} />;
}

function Formulaire({ id, initiale, options, retour, enregistre }: Props & { enregistre: () => void }) {
  const modifier = id !== undefined;
  const [s, setS] = useState<SaisieParcelle>(initiale);
  const { erreurs, bandeau, enCours, envoyer } = useEnregistrement<SaisieParcelle, ResultatFormulaire<CaseParcelle>>();
  const [recap, setRecap] = useState<Recap | null>(null);
  const maj = (k: keyof SaisieParcelle) => (e: { target: { value: string } }) => setS((x) => ({ ...x, [k]: e.target.value }));

  function enregistrer() {
    envoyer({
      saisie: s,
      action: (saisie) => enregistrerParcelleAction({ id, saisie }),
      reussi: (r) => {
        enregistre();
        setRecap(r.recap);
      },
    });
  }

  return (
    <main className="contenu formulaire formulaire-achat formulaire-usage formulaire-admin">
      <Entete titre={modifier ? "Modifier la parcelle" : "Nouvelle parcelle"} retour={retour} texteRetour="Retour à l'admin" />
      {recap ? (
        <Fait titre={modifier ? "Parcelle modifiée" : "Parcelle enregistrée"} recap={recap}>
          {!modifier && (
            <button
              type="button"
              className="enregistrer"
              onClick={() => {
                setRecap(null);
                setS((x) => ({ ...x, section: "", surfacePac: "", surfaceCadastre: "", proprietaire: "", finDeBail: "" }));
              }}
            >
              + Saisir une autre parcelle
            </button>
          )}
          <Link href={retour} className="enregistrer secondaire">Retour à l&apos;admin</Link>
        </Fait>
      ) : (
        <>
          <Bandeau texte={bandeau} />
          <section aria-label="La parcelle" className="cadre-usage">
            <div className="deux-colonnes">
              <Case id="p-lieu" libelle="Lieu-dit" erreur={erreurs.lieuDit}>
                <select {...attrs("p-lieu", erreurs.lieuDit)} value={s.lieuDit} onChange={maj("lieuDit")}>
                  <option value="">Choisir un lieu-dit</option>
                  {options.lieuxDits.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </Case>
              <Case id="p-commune" libelle="Commune" erreur={erreurs.commune}>
                <select {...attrs("p-commune", erreurs.commune)} value={s.commune} onChange={maj("commune")}>
                  <option value="">Choisir une commune</option>
                  {options.communes.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Case>
            </div>
            <div className="deux-colonnes">
              <Case id="p-section" libelle="Section (ex. ZC 22)" erreur={erreurs.section}>
                <input {...attrs("p-section", erreurs.section)} type="text" value={s.section} onChange={maj("section")} />
              </Case>
              <Case id="p-proprietaire" libelle="Propriétaire" facultatif>
                <input {...attrs("p-proprietaire")} type="text" value={s.proprietaire} onChange={maj("proprietaire")} />
              </Case>
            </div>
            <div className="deux-colonnes">
              <Case id="p-pac" libelle="Surface PAC" erreur={erreurs.surfacePac} unite="ha">
                <input {...attrs("p-pac", erreurs.surfacePac)} type="text" inputMode="decimal" value={s.surfacePac} onChange={maj("surfacePac")} />
              </Case>
              <Case id="p-cadastre" libelle="Surface cadastre" erreur={erreurs.surfaceCadastre} unite="ha" facultatif>
                <input {...attrs("p-cadastre", erreurs.surfaceCadastre)} type="text" inputMode="decimal" value={s.surfaceCadastre} onChange={maj("surfaceCadastre")} />
              </Case>
            </div>
            <div className="deux-colonnes">
              <Case id="p-bail" libelle="Fin de bail" facultatif>
                <input {...attrs("p-bail")} type="date" value={s.finDeBail} onChange={maj("finDeBail")} />
              </Case>
            </div>
          </section>
          <Pied retour={retour} enCours={enCours} enregistrer={enregistrer} libelle={modifier ? "Enregistrer les modifications" : "Enregistrer la parcelle"} />
        </>
      )}
    </main>
  );
}
