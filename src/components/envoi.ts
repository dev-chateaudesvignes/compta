"use client";
/**
 * Envoi d'un formulaire au serveur : une coupure internet ou une session expirée ne fait jamais perdre la saisie (message
 * dans le bandeau), et un nouvel essai après une réponse perdue ne crée pas de doublon.
 */
import { unstable_rethrow } from "next/navigation";
import { useCallback, useRef } from "react";
import type { Essais } from "@/lib/formulaires/essais";

const HORS_LIGNE = "Pas de connexion internet. Votre saisie est toujours là : réessayez quand la connexion est revenue.";
const DECONNECTE =
  "Vous n'êtes plus connecté. Votre saisie est toujours là : ouvrez l'app dans un autre onglet, reconnectez-vous, puis revenez ici et réessayez.";
const PANNE = "Le serveur ne répond pas. Votre saisie est toujours là : réessayez dans un moment.";

async function raison(): Promise<string> {
  if (!navigator.onLine) return HORS_LIGNE;
  try {
    // Sans session, toute page renvoie vers /connexion.
    const r = await fetch(window.location.pathname, { method: "HEAD", redirect: "manual", cache: "no-store" });
    return r.type === "opaqueredirect" ? DECONNECTE : PANNE;
  } catch {
    return HORS_LIGNE;
  }
}

/** Appelle une server action ; si la réponse n'arrive pas, renvoie `secours(message)` au lieu de planter. */
export async function appeler<T>(action: () => Promise<T>, secours: (message: string) => T): Promise<T> {
  try {
    const r = await action();
    if (r !== undefined) return r;
  } catch (e) {
    unstable_rethrow(e); // redirection de Next
  }
  return secours(await raison());
}

/**
 * Essais d'une création dont on ne sait pas s'ils ont été écrits (`incertain`). Ils sont joints à l'envoi suivant : le
 * serveur reprend ce qu'ils ont laissé au lieu de créer un doublon (src/lib/formulaires/essais.ts).
 */
export function useEssais<S>() {
  const ref = useRef<{ depuis: number; saisies: S[] } | null>(null);
  const joindre = useCallback((): Essais<S> | undefined => {
    const e = ref.current;
    return e ? { ecouleMs: Math.max(0, Date.now() - e.depuis), saisies: e.saisies } : undefined;
  }, []);
  /** À appeler après chaque réponse ; `debut` = heure de l'envoi. */
  const noter = useCallback((saisie: S, debut: number, r: { ok: boolean; incertain?: boolean }) => {
    if (r.ok) ref.current = null;
    else if (r.incertain) ref.current = { depuis: ref.current?.depuis ?? debut, saisies: [...(ref.current?.saisies ?? []), saisie].slice(-5) };
  }, []);
  return { joindre, noter };
}
