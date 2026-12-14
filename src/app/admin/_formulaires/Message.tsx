import Link from "next/link";
import { BarreHaut } from "@/components/BarreHaut";
import type { ChoixCampagne } from "@/lib/donnees/campagnes";

/** Page sans formulaire (enregistrement introuvable). */
export function PageMessage({ titre, message, campagnes, courante }: { titre: string; message: string; campagnes: ChoixCampagne[]; courante?: string }) {
  return (
    <div className="page admin">
      <BarreHaut active="admin" campagnes={campagnes} courante={courante} />
      <main className="contenu">
        <h1>{titre}</h1>
        <p className="aucune">{message}</p>
        <Link href="/admin" className="annuler">Retour à l&apos;admin</Link>
      </main>
    </div>
  );
}
