"use client";
/**
 * Formulaire Nouvelle / Modifier livraison (maquettes NouvelleLivraison / ModifierLivraison.dc.html).
 * Valeurs proposées en gris (placeholder) : poids net, poids calibré, orgettes. Les contrôles sont faits
 * par le serveur (src/lib/formulaires/livraison.ts) : rien n'est écrit tant qu'il reste une case en rouge.
 */
import Link from "next/link";
import { useState, useTransition } from "react";
import { useChangementDeCampagne } from "@/components/changement-campagne";
import { appeler, useEssais } from "@/components/envoi";
import { Neuf } from "@/components/Neuf";
import { CHAMPS_LIVRAISON, champsDuFormulaire, lireNombreFr, preremplir, type CleChampLivraison } from "@/lib/calculs/livraisons";
import { nombreFr } from "@/lib/calculs/format";
import type { Erreurs } from "@/lib/formulaires/livraison";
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
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [bandeau, setBandeau] = useState<string | null>(null);
  const [fait, setFait] = useState<Extract<ResultatEnregistrement, { ok: true }> | null>(null);
  const [enCours, demarrer] = useTransition();
  const essais = useEssais<Record<string, string>>();
  // Les champs proposés sont ceux de la campagne.
  useChangementDeCampagne(campagne.slug, null, () => {
    setSaisie((s) => ({ ...s, assolementId: "", cultureId: cultures.some((c) => c.cultureId === s.cultureId) ? s.cultureId : (initiale.cultureId ?? "") }));
    setErreurs({});
    setBandeau(null);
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

  const changer = (k: string, v: string) => setSaisie((s) => ({ ...s, [k]: v }));
  const choisirCulture = (cultureId: string) => setSaisie((s) => ({ ...s, cultureId, assolementId: "" }));

  function enregistrer() {
    if (enCours) return; // double clic : une seule demande
    demarrer(async () => {
      const debut = Date.now();
      const r = await appeler<ResultatEnregistrement>(
        () => enregistrerLivraison({ id, campagne: campagne.slug, saisie, essais: essais.joindre() }),
        (message) => ({ ok: false, erreurs: {}, bandeau: message, incertain: true }),
      );
      essais.noter(saisie, debut, r);
      if (r.ok) {
        enregistre();
        setFait(r);
        setErreurs({});
        setBandeau(null);
      } else {
        setErreurs(r.erreurs);
        setBandeau(r.bandeau);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  function encore() {
    setFait(null);
    setSaisie({ cultureId: saisie.cultureId, assolementId: "", date: initiale.date ?? "" });
  }

  const lienRetour = retours[saisie.cultureId ?? ""] ?? retour;

  return (
    <main className="contenu formulaire">
      <div className="entete-formulaire">
        <div>
          <h1>{modifier ? "Modifier la livraison" : "Nouvelle livraison"}</h1>
          <p className="campagne-formulaire">Campagne {campagne.nom}</p>
        </div>
        <Link href={lienRetour} className="annuler">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          Retour aux livraisons
        </Link>
      </div>

      {fait ? (
        <div className="fait">
          <div className="rond-fait">
            <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
          </div>
          <h2 role="status">{modifier ? "Livraison modifiée" : "Livraison enregistrée"}</h2>
          <dl className="recap">
            {fait.recap.map((r) => (
              <div key={r.k}>
                <dt>{r.k}</dt>
                <dd>{r.v}</dd>
              </div>
            ))}
          </dl>
          <div className="boutons-fait">
            {!modifier && (
              <button type="button" className="enregistrer" onClick={encore}>
                + Saisir une autre livraison
              </button>
            )}
            <Link href={lienRetour} className="enregistrer secondaire">Voir les livraisons</Link>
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

          <section aria-label="La livraison" className="cadre-formulaire" style={{ borderColor: culture?.couleur ?? "#C9CEC6" }}>
            <div className="groupe">
              <span id="lab-cult" className="etiquette">Culture</span>
              <div role="group" aria-labelledby="lab-cult" className="choix-cultures">
                {cultures.map((c) => {
                  const on = c.cultureId === saisie.cultureId;
                  return (
                    <button
                      key={c.cultureId}
                      type="button"
                      className="bouton-culture"
                      aria-pressed={on}
                      onClick={() => choisirCulture(c.cultureId)}
                      style={on ? { borderColor: c.couleur, background: `color-mix(in srgb, ${c.couleur} 16%, white)` } : undefined}
                    >
                      <span className="pastille-culture" style={{ background: c.couleur }} />
                      {c.nom}
                    </button>
                  );
                })}
              </div>
              {erreurs.cultureId && <span role="alert" className="message-erreur">{erreurs.cultureId}</span>}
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
                  {erreurs.assolementId && <span role="alert" className="message-erreur">{erreurs.assolementId}</span>}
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
                            id={`f-${k}`}
                            className={`saisie${erreur ? " en-erreur" : ""}`}
                            type={k === "date" ? "date" : "text"}
                            inputMode={k === "numeroBl" ? "numeric" : texte ? undefined : "decimal"}
                            value={saisie[k] ?? ""}
                            placeholder={propose !== null && propose !== undefined ? nombreFr(propose, 0) : undefined}
                            onChange={(e) => changer(k, e.target.value)}
                            aria-invalid={!!erreur}
                            aria-describedby={erreur ? `e-${k}` : undefined}
                          />
                          {d.unite && <span className="unite">{d.unite}</span>}
                        </div>
                        {FORMULES[k] && <span className="formule">{FORMULES[k]}</span>}
                        {erreur && <span id={`e-${k}`} role="alert" className="message-erreur">{erreur}</span>}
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

          <div className="pied-formulaire">
            <Link href={lienRetour} className="annuler">Annuler</Link>
            <button type="button" className="enregistrer" onClick={enregistrer} disabled={enCours || !culture} aria-busy={enCours}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
              {enCours ? "Enregistrement…" : modifier ? "Enregistrer les modifications" : "Enregistrer la livraison"}
            </button>
          </div>
        </>
      )}
    </main>
  );
}
