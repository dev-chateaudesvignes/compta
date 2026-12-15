"use client";
/** Une page n'a pas pu s'afficher (Airtable ne répond pas, coupure) : message en français, menu encore là. */
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { BarreHaut } from "@/components/BarreHaut";

export default function Erreur({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  return (
    <div className="page">
      <BarreHaut campagnes={[]} />
      <main className="contenu page-message">
        <h1>La page ne s&apos;est pas affichée</h1>
        <p role="alert">Les données ne répondent pas. Réessayez dans un moment.</p>
        <button
          type="button"
          className="enregistrer"
          disabled={enCours}
          onClick={() =>
            demarrer(() => {
              router.refresh();
              reset();
            })
          }
        >
          {enCours ? "Chargement…" : "Réessayer"}
        </button>
      </main>
    </div>
  );
}
