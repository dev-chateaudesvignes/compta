"use client";
/**
 * Fenêtre « Oui, supprimer / Non, garder » (CLAUDE.md §6 : toute suppression est confirmée).
 * `supprimer` appelle la server action ; son message d'échec s'affiche dans la fenêtre.
 */
import { useEffect, useRef, useState, useTransition } from "react";
import { appeler } from "./envoi";

type Resultat = { ok: true } | { ok: false; message: string };
type Props = {
  question: string;
  supprimer: () => Promise<Resultat>;
  fermer: () => void;
  /** Après la suppression (ex. router.refresh()). */
  apres: () => void;
  /** Autre action à confirmer (« Suppression » par défaut). */
  libelles?: { oui: string; non: string; enCours: string };
};

const SUPPRESSION = { oui: "Oui, supprimer", non: "Non, garder", enCours: "Suppression…" };

export function ConfirmerSuppression({ question, supprimer, fermer, apres, libelles = SUPPRESSION }: Props) {
  const garder = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  useEffect(() => {
    garder.current?.focus(); // le choix sans risque a le focus
    const touche = (e: KeyboardEvent) => e.key === "Escape" && !enCours && fermer();
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [fermer, enCours]);

  const oui = () =>
    demarrer(async () => {
      const r = await appeler<Resultat>(supprimer, (m) => ({ ok: false, message: m }));
      if (r.ok) apres();
      else setMessage(r.message);
    });

  return (
    <div className="fond-detail">
      <button type="button" tabIndex={-1} aria-label={libelles.non} className="voile-detail" onClick={() => !enCours && fermer()} />
      <div role="alertdialog" aria-modal="true" aria-labelledby="conf-q" className="fenetre-detail fenetre-confirmer">
        <h2 id="conf-q">{question}</h2>
        {message && <p role="alert" className="message-erreur">{message}</p>}
        <div className="boutons-detail">
          <button type="button" ref={garder} onClick={fermer} disabled={enCours} className="bouton-fermer">{libelles.non}</button>
          <button type="button" onClick={oui} disabled={enCours} aria-busy={enCours} className={libelles === SUPPRESSION ? "bouton-supprimer" : "enregistrer"}>
            {enCours ? libelles.enCours : libelles.oui}
          </button>
        </div>
      </div>
    </div>
  );
}
