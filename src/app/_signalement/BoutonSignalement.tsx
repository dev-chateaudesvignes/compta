"use client";
/**
 * Bouton en bas à droite de toutes les pages : un problème, un chiffre douteux, une remarque. Il reste dans la mise en
 * page commune : un message commencé est gardé en fermant la fenêtre ou en changeant de page.
 */
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { appeler } from "@/components/envoi";
import { PAGE_GENERALE, pageDeLAdresse, RUBRIQUES, TYPES_SIGNALEMENT, type ErreursSignalement, type SaisieSignalement } from "@/lib/formulaires/signalement";
import { envoyerSignalementAction, type ResultatSignalement } from "./actions";

export function BoutonSignalement() {
  const chemin = usePathname();
  const [ouvert, setOuvert] = useState(false);
  const [type, setType] = useState<SaisieSignalement["type"]>(null);
  const [page, setPage] = useState(PAGE_GENERALE);
  const [texte, setTexte] = useState("");
  const [erreurs, setErreurs] = useState<ErreursSignalement>({});
  const [panne, setPanne] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState(false);
  const [enCours, demarrer] = useTransition();
  const bouton = useRef<HTMLButtonElement>(null);
  const titre = useRef<HTMLHeadingElement>(null);

  const fermer = () => {
    setOuvert(false);
    bouton.current?.focus();
  };
  useEffect(() => {
    if (!ouvert) return;
    titre.current?.focus();
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuvert(false);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [ouvert, envoye]);

  if (chemin === "/connexion") return null;

  function ouvrir() {
    setPage(pageDeLAdresse(chemin));
    setErreurs({});
    setPanne(null);
    setEnvoye(false);
    setOuvert(true);
  }

  function envoyer() {
    if (enCours) return;
    demarrer(async () => {
      const r = await appeler<ResultatSignalement>(
        () =>
          envoyerSignalementAction({
            type,
            page,
            texte,
            adresse: `${window.location.pathname}${window.location.search}`.slice(0, 500),
            ecran: `${window.innerWidth} × ${window.innerHeight}`,
          }),
        (message) => ({ ok: false, erreurs: {}, message }),
      );
      setErreurs(r.ok ? {} : r.erreurs);
      setPanne(r.ok ? null : (r.message ?? null));
      if (!r.ok) return;
      setType(null);
      setTexte("");
      setEnvoye(true);
    });
  }

  return (
    <>
      <button ref={bouton} type="button" className="bouton-signalement" onClick={ouvrir}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4.5h16v11.5H11l-5 4v-4H4z" /><path d="M8 8.5h8M8 12h5" /></svg>
        Un problème, une remarque ?
      </button>
      {ouvert && (
        <div className="fond-detail">
          <button type="button" tabIndex={-1} aria-label="Fermer la fenêtre" className="voile-detail" onClick={fermer} />
          <div role="dialog" aria-modal="true" aria-labelledby="sig-titre" className="fenetre-detail fenetre-signalement">
            {envoye ? (
              <>
                <h2 id="sig-titre" ref={titre} tabIndex={-1}>✓ Merci, votre message est envoyé.</h2>
                <div className="boutons-detail">
                  <button type="button" className="enregistrer" onClick={fermer}>Fermer</button>
                </div>
              </>
            ) : (
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  envoyer();
                }}
              >
                <h2 id="sig-titre" ref={titre} tabIndex={-1}>Un problème, une remarque ?</h2>
                {panne && <p role="alert" className="message-erreur">{panne}</p>}
                <fieldset className={erreurs.type ? "en-erreur" : undefined} disabled={enCours}>
                  <legend className="etiquette">Type</legend>
                  {TYPES_SIGNALEMENT.map((t) => (
                    <label key={t.type} className={type === t.type ? "on" : undefined}>
                      <input
                        type="radio"
                        name="sig-type"
                        checked={type === t.type}
                        onChange={() => {
                          setType(t.type);
                          setErreurs((x) => ({ ...x, type: undefined }));
                        }}
                      />
                      {t.libelle}
                    </label>
                  ))}
                </fieldset>
                {erreurs.type && <p role="alert" className="message-erreur">{erreurs.type}</p>}
                <label htmlFor="sig-page" className="etiquette">Page</label>
                <select id="sig-page" className="saisie" value={page} disabled={enCours} onChange={(e) => setPage(e.target.value)}>
                  <option>{PAGE_GENERALE}</option>
                  {RUBRIQUES.map((r) => (
                    <optgroup key={r.rubrique} label={r.rubrique}>
                      {r.pages.map((p) => <option key={p}>{p}</option>)}
                    </optgroup>
                  ))}
                </select>
                <label htmlFor="sig-texte" className="etiquette">Explication</label>
                <textarea
                  id="sig-texte"
                  rows={5}
                  maxLength={5000}
                  className={`saisie${erreurs.texte ? " en-erreur" : ""}`}
                  aria-invalid={!!erreurs.texte}
                  disabled={enCours}
                  value={texte}
                  onChange={(e) => {
                    setTexte(e.target.value);
                    setErreurs((x) => ({ ...x, texte: undefined }));
                  }}
                />
                {erreurs.texte && <p role="alert" className="message-erreur">{erreurs.texte}</p>}
                <div className="boutons-detail">
                  <button type="button" className="bouton-fermer" disabled={enCours} onClick={fermer}>Annuler</button>
                  <button type="submit" className="enregistrer" disabled={enCours} aria-busy={enCours}>{enCours ? "Envoi…" : "Envoyer"}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
