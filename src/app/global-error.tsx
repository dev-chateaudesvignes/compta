"use client";
/** Dernier recours : même la mise en page commune n'a pas pu s'afficher. */
import "./globals.css";

export default function ErreurGenerale() {
  return (
    <html lang="fr">
      <body>
        <main className="contenu page-message">
          <h1>La page ne s&apos;est pas affichée</h1>
          <p role="alert">Réessayez dans un moment.</p>
          <button type="button" className="enregistrer" onClick={() => window.location.reload()}>Réessayer</button>
        </main>
      </body>
    </html>
  );
}
