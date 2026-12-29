"use client";
/**
 * Achats et usages : la date n'est pas dans la campagne affichée (décision du 15/12/2026, S-18). Rien n'est écrit avant la
 * réponse ; changer de campagne garde la saisie et montre la nouvelle répartition avant d'enregistrer.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { jourFr } from "@/lib/calculs/cellule";
import { campagneDeLaDate } from "@/lib/calculs/dates";
import type { CampagneDuFormulaire } from "@/lib/donnees/campagnes";
import { useFenetre } from "./fenetre";

type Question = { date: string; affichee: string; autre: CampagneDuFormulaire };

/**
 * `aPoser(date)` : la question est à poser ; le serveur contrôle d'abord la saisie (les erreurs passent avant), sans rien
 * écrire, puis `demander(date)` l'affiche.
 */
export function useQuestionCampagne(o: {
  campagne: { slug: string; nom: string };
  campagnes: readonly CampagneDuFormulaire[];
  /** Date enregistrée (Modifier) : pas de question tant qu'elle ne change pas. */
  dateEnregistree?: string;
}) {
  const [question, setQuestion] = useState<Question | null>(null);
  const [confirmee, setConfirmee] = useState<string | null>(null);
  const cle = (date: string) => `${date}|${o.campagne.slug}`;
  const autreCampagne = (date: string) => {
    if (!date || date === o.dateEnregistree || confirmee === cle(date)) return undefined;
    const autre = campagneDeLaDate(o.campagnes, date); // dans aucune campagne : refusée par le serveur
    return autre?.slug === o.campagne.slug ? undefined : autre;
  };
  return {
    question,
    aPoser: (date: string) => autreCampagne(date) !== undefined,
    demander(date: string) {
      const autre = autreCampagne(date);
      if (autre) setQuestion({ date, affichee: o.campagne.nom, autre });
    },
    confirmer() {
      if (question) setConfirmee(cle(question.date));
      setQuestion(null);
    },
    fermer: () => setQuestion(null),
  };
}

export function QuestionCampagne({ qc, enregistrer, ...o }: { qc: ReturnType<typeof useQuestionCampagne>; chemin?: string; enregistrer: () => void }) {
  if (!qc.question) return null;
  const garder = () => {
    qc.confirmer();
    enregistrer();
  };
  return <Fenetre {...o} question={qc.question} fermer={qc.fermer} garder={garder} />;
}

function Fenetre({ question, chemin, garder, fermer }: {
  question: Question;
  /** Adresse du formulaire, pour changer de campagne ; absent = Modifier (la campagne ne change pas). */
  chemin?: string;
  garder: () => void;
  fermer: () => void;
}) {
  const router = useRouter();
  const premier = useFenetre(fermer);
  const { date, affichee, autre } = question;
  return (
    <div className="fond-detail">
      <button type="button" tabIndex={-1} aria-label="Fermer" className="voile-detail" onClick={fermer} />
      <div role="alertdialog" aria-modal="true" aria-labelledby="qc-titre" aria-describedby="qc-texte" className="fenetre-detail fenetre-campagne">
        <h2 id="qc-titre">Quelle campagne ?</h2>
        <p id="qc-texte">
          Le {jourFr(date)} est dans la campagne <b>{autre.nom}</b>. La campagne affichée est <b>{affichee}</b>.
        </p>
        <div className="boutons-detail">
          <button type="button" ref={premier} className="bouton-fermer" onClick={fermer}>Changer la date</button>
          {chemin && autre.ouverte && (
            <button
              type="button"
              className="bouton-fermer"
              onClick={() => {
                fermer();
                router.push(`${chemin}?campagne=${autre.slug}`);
              }}
            >
              Passer à {autre.nom}
            </button>
          )}
          <button type="button" className="enregistrer" onClick={garder}>Enregistrer dans {affichee}</button>
        </div>
      </div>
    </div>
  );
}
