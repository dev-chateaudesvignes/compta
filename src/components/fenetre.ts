"use client";
import { useEffect, useRef } from "react";

/** Fenêtre au-dessus de la page : focus sur le bouton qui reçoit la référence, Échap ferme (sauf `bloquee`). */
export function useFenetre(fermer: () => void, bloquee = false) {
  const premier = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    premier.current?.focus();
    const touche = (e: KeyboardEvent) => e.key === "Escape" && !bloquee && fermer();
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [fermer, bloquee]);
  return premier;
}
