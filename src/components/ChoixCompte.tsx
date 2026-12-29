import Link from "next/link";

/** « Compte réel » / « Compte d'exploitation prévisionnel » (Main.dc.html) / « Historique ». */
export function ChoixCompte({ actif, campagne }: { actif: "reel" | "previsionnel" | "historique"; campagne?: string }) {
  const q = campagne ? `?campagne=${campagne}` : "";
  return (
    <nav className="choix-compte" aria-label="Type de compte">
      <Link href={`/${q}`} className={`mode-compte${actif === "reel" ? " on" : ""}`} aria-current={actif === "reel" ? "page" : undefined}>Compte réel</Link>
      <Link href={`/previsionnel${q}`} className={`mode-compte${actif === "previsionnel" ? " on" : ""}`} aria-current={actif === "previsionnel" ? "page" : undefined}>
        Compte d&apos;exploitation prévisionnel
      </Link>
      <Link href={`/historique${q}`} className={`mode-compte${actif === "historique" ? " on" : ""}`} aria-current={actif === "historique" ? "page" : undefined}>Historique</Link>
    </nav>
  );
}
