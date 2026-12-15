"use client";
/**
 * Formulaire Nouvelle / Modifier vente (maquettes NouvelleVente / ModifierVente.dc.html).
 * Montant net et prix moyen calculés à l'écran ; contrôles faits par le serveur (src/lib/formulaires/vente.ts).
 */
import Link from "next/link";
import { useState, useTransition } from "react";
import { memeCulture, useChangementDeCampagne } from "@/components/changement-campagne";
import { appeler, useEssais } from "@/components/envoi";
import { Neuf } from "@/components/Neuf";
import { nombreFr } from "@/lib/calculs/format";
import { lireNombreFr } from "@/lib/calculs/livraisons";
import { montantNetVente, prixMoyenVente, TYPES_FORMULAIRE_VENTE } from "@/lib/calculs/ventes";
import type { ErreursVente } from "@/lib/formulaires/vente";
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

const COCHE = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>;

export function FormulaireVente(props: Props) {
  return <Neuf signature={JSON.stringify(props.initiale)} formulaire={Formulaire} props={props} />;
}

function Formulaire({ id, campagne, cultures, initiale, retours, retour, enregistre }: Props & { enregistre: () => void }) {
  const modifier = id !== undefined;
  const [s, setS] = useState<Record<string, string>>(initiale);
  const [erreurs, setErreurs] = useState<ErreursVente>({});
  const [bandeau, setBandeau] = useState<string | null>(null);
  const [recap, setRecap] = useState<{ k: string; v: string }[] | null>(null);
  const [enCours, demarrer] = useTransition();
  const essais = useEssais<Record<string, string>>();
  useChangementDeCampagne(campagne.slug, cultures, (avant) => {
    const trouver = memeCulture(avant, cultures);
    setS((x) => ({ ...x, syntheseId: trouver(x.syntheseId ?? "") ?? initiale.syntheseId ?? "" }));
    setErreurs({});
    setBandeau(null);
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
    if (enCours) return;
    demarrer(async () => {
      const debut = Date.now();
      const r = await appeler<ResultatVente>(
        () => enregistrerVente({ id, campagne: campagne.slug, saisie: s, essais: essais.joindre() }),
        (message) => ({ ok: false, erreurs: {}, bandeau: message, incertain: true }),
      );
      essais.noter(s, debut, r);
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

  const champ = (k: "quantiteT" | "montantBrutEur" | "taxesEur" | "cotisationsEur", libelle: string, unite: string, facultatif = false) => (
    <div className="groupe">
      <label htmlFor={`f-${k}`} className="etiquette">
        {libelle} {facultatif && <span className="facultatif petit">(facultatif)</span>}
      </label>
      <div className="saisie-unite">
        <input
          id={`f-${k}`}
          className={`saisie${erreurs[k] ? " en-erreur" : ""}`}
          type="text"
          inputMode="decimal"
          value={s[k] ?? ""}
          onChange={(e) => changer(k, e.target.value)}
          aria-invalid={!!erreurs[k]}
          aria-describedby={erreurs[k] ? `e-${k}` : undefined}
        />
        <span className="unite">{unite}</span>
      </div>
      {erreurs[k] && <span id={`e-${k}`} role="alert" className="message-erreur">{erreurs[k]}</span>}
    </div>
  );

  return (
    <main className="contenu formulaire">
      <div className="entete-formulaire">
        <div>
          <h1>{modifier ? "Modifier la vente" : "Nouvelle vente"}</h1>
          <p className="campagne-formulaire">Campagne {campagne.nom}</p>
        </div>
        <Link href={lienRetour} className="annuler">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          Retour aux ventes
        </Link>
      </div>

      {recap ? (
        <div className="fait">
          <div className="rond-fait">
            <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
          </div>
          <h2 role="status">{modifier ? "Vente modifiée" : "Vente enregistrée"}</h2>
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

          <section aria-label="La vente" className="cadre-formulaire etroit" style={{ borderColor: culture?.couleur ?? "#C9CEC6" }}>
            <div className="groupe">
              <span id="lab-type" className="etiquette">Que vendez-vous ?</span>
              <div role="radiogroup" aria-labelledby="lab-type" className="choix-types">
                {TYPES_FORMULAIRE_VENTE.map((t) => {
                  const on = s.type === t;
                  return (
                    <button key={t} type="button" role="radio" aria-checked={on} className={`bouton-culture bouton-type${on ? " choisi" : ""}`} onClick={() => choisirType(t)}>
                      <span className="case-type">{on && COCHE}</span>
                      {t}
                    </button>
                  );
                })}
              </div>
              {erreurs.type && <span role="alert" className="message-erreur">{erreurs.type}</span>}
            </div>

            <div className="groupe date-courte">
              <label htmlFor="f-date" className="etiquette">Date</label>
              <input
                id="f-date"
                className={`saisie${erreurs.date ? " en-erreur" : ""}`}
                type="date"
                value={s.date ?? ""}
                onChange={(e) => changer("date", e.target.value)}
                aria-invalid={!!erreurs.date}
                aria-describedby={erreurs.date ? "e-date" : undefined}
              />
              {erreurs.date && <span id="e-date" role="alert" className="message-erreur">{erreurs.date}</span>}
            </div>

            <div className="groupe">
              <span id="lab-cult" className="etiquette">Culture</span>
              <div role="group" aria-labelledby="lab-cult" className="choix-cultures cinq">
                {cultures.map((c) => {
                  const on = c.syntheseId === s.syntheseId;
                  const desactivee = grain && !c.seLivre;
                  return (
                    <button
                      key={c.syntheseId}
                      type="button"
                      className="bouton-culture"
                      aria-pressed={on}
                      disabled={desactivee}
                      onClick={() => changer("syntheseId", c.syntheseId)}
                      style={on ? { borderColor: c.couleur, background: `color-mix(in srgb, ${c.couleur} 16%, white)` } : undefined}
                    >
                      <span className="pastille-culture" style={{ background: c.couleur }} />
                      {c.nom}
                    </button>
                  );
                })}
              </div>
              {erreurs.syntheseId && <span role="alert" className="message-erreur">{erreurs.syntheseId}</span>}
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
                  <b>{net === null ? "—" : `${nombreFr(net, 2)} €`}</b>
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

          <div className="pied-formulaire etroit">
            <Link href={lienRetour} className="annuler">Annuler</Link>
            <button type="button" className="enregistrer" onClick={enregistrer} disabled={enCours} aria-busy={enCours}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
              {enCours ? "Enregistrement…" : modifier ? "Enregistrer les modifications" : "Enregistrer la vente"}
            </button>
          </div>
        </>
      )}
    </main>
  );
}
