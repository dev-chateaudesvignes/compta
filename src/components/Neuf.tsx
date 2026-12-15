"use client";
/**
 * Formulaire remis à neuf quand on y revient après un enregistrement. Next garde les pages quittées avec leur état
 * (cacheComponents) : sans cela, « + Nouveau » rouvrirait l'ancien écran « enregistré ». Une saisie en cours, elle, est
 * gardée. `signature` = valeurs de départ : si elles arrivent à jour après la remise à neuf, elles sont reprises.
 */
import { useCallback, useLayoutEffect, useRef, useState, type ComponentType } from "react";

export function Neuf<P extends object>({ signature, formulaire: Formulaire, props }: {
  signature: string;
  /** `enregistre` : à appeler quand l'enregistrement a réussi. */
  formulaire: ComponentType<P & { enregistre: () => void }>;
  props: P;
}) {
  const [version, setVersion] = useState(0);
  const fait = useRef(false);
  /** Remis à neuf et pas encore touché. */
  const intact = useRef(false);
  const derniere = useRef(signature);

  // Le nettoyage d'un effet de mise en page s'exécute quand la page est masquée.
  useLayoutEffect(
    () => () => {
      if (!fait.current) return;
      fait.current = false;
      intact.current = true;
      setVersion((v) => v + 1);
    },
    [],
  );
  useLayoutEffect(() => {
    if (derniere.current === signature) return;
    derniere.current = signature;
    if (intact.current) setVersion((v) => v + 1);
  }, [signature]);

  const enregistre = useCallback(() => {
    fait.current = true;
  }, []);
  const touche = () => {
    intact.current = false;
  };
  return (
    <div className="neuf" onInputCapture={touche} onClickCapture={touche}>
      <Formulaire key={version} {...props} enregistre={enregistre} />
    </div>
  );
}

/** Ferme un menu ou une fenêtre quand la page est quittée (elle serait encore ouverte au retour). */
export function useEnQuittant(fermer: () => void) {
  const f = useRef(fermer);
  useLayoutEffect(() => {
    f.current = fermer;
  });
  useLayoutEffect(() => () => f.current(), []);
}
