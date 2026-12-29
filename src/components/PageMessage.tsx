import Link from "next/link";
import type { ChoixCampagne } from "@/lib/donnees/campagnes";
import { BarreHaut, type Page } from "./BarreHaut";

/** Page sans formulaire : enregistrement introuvable, ou rien à saisir dans la campagne. */
export function PageMessage({ page, titre, message, retour, ...barre }: {
  page: Page;
  titre: string;
  message: string;
  retour?: { href: string; texte: string };
  campagnes: ChoixCampagne[];
  courante?: string;
  choisie?: boolean;
}) {
  return (
    <div className={`page ${page}`}>
      <BarreHaut active={page} {...barre} />
      <main className="contenu">
        <h1>{titre}</h1>
        <p className="aucune">{message}</p>
        {retour && <Link href={retour.href} className="annuler">{retour.texte}</Link>}
      </main>
    </div>
  );
}
