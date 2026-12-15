import Link from "next/link";
import { BarreHaut } from "@/components/BarreHaut";

export default function PageIntrouvable() {
  return (
    <div className="page">
      <BarreHaut campagnes={[]} />
      <main className="contenu page-message">
        <h1>Cette page n&apos;existe pas</h1>
        <Link href="/" className="enregistrer">Retour à la synthèse</Link>
      </main>
    </div>
  );
}
