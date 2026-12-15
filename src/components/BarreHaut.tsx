import Link from "next/link";
import { ChoixCampagne } from "./ChoixCampagne";
import type { ChoixCampagne as Choix } from "@/lib/donnees/campagnes";

type Page = "synthese" | "livraisons" | "ventes" | "achats" | "usages" | "admin";

const ICONES: Record<Page, React.ReactNode> = {
  synthese: (<><path d="M4 11.5 14 4l10 7.5" /><path d="M6.5 10v13h15V10" /><path d="M11.5 23v-6.5h5V23" /></>),
  livraisons: (<><path d="M2.5 8.5h18v8h-18z" /><path d="M4.5 8.5c2-3.8 12-3.8 14 0" /><circle cx="7.5" cy="20" r="2.4" /><circle cx="14.5" cy="20" r="2.4" /><path d="M20.5 14h5" /></>),
  ventes: (<><circle cx="11" cy="15" r="7.5" /><path d="M14 12a3.5 3.5 0 1 0 0 6M7.5 14h5M7.5 16.5h5" /><path d="M20 7.5 24.5 3M20.5 3h4v4" /></>),
  achats: (<><path d="M3 4.5h3l2.6 12.5h12.4l2.4-9H7.5" /><circle cx="10.5" cy="21.5" r="1.8" /><circle cx="19" cy="21.5" r="1.8" /></>),
  usages: (<><path d="M10 2.8h8" /><path d="M14 2.8v10" /><path d="M8.5 12.8h11v5.4a5.5 5.5 0 0 1-11 0z" /></>),
  admin: (<><circle cx="14" cy="14" r="3.6" /><path d="M14 2.8l1.9 2.6 3.1-.9.6 3.2 3.1 1-1 3.1 2.5 2.1-2.5 2.1 1 3.1-3.1 1-.6 3.2-3.1-.9L14 25.2l-1.9-2.6-3.1.9-.6-3.2-3.1-1 1-3.1L3.8 14l2.5-2.1-1-3.1 3.1-1 .6-3.2 3.1.9z" /></>),
};

// `pret: false` = écran pas encore construit : affiché, mais pas cliquable.
const PAGES: { page: Page; libelle: string; href: string; pret: boolean }[] = [
  { page: "synthese", libelle: "Synthèse", href: "/", pret: true },
  { page: "livraisons", libelle: "Livraisons", href: "/livraisons", pret: true },
  { page: "ventes", libelle: "Ventes", href: "/ventes", pret: true },
  { page: "achats", libelle: "Achats", href: "/achats", pret: true },
  { page: "usages", libelle: "Usages", href: "/usages", pret: true },
  { page: "admin", libelle: "Admin", href: "/admin", pret: true },
];

export function BarreHaut({ active, campagnes, courante, choisie = true }: {
  active?: Page;
  campagnes: Choix[];
  courante?: string;
  /** false = campagne par défaut, pas choisie par l'utilisateur : les liens ne l'imposent pas aux autres écrans. */
  choisie?: boolean;
}) {
  const q = courante && choisie ? `?campagne=${courante}` : "";
  return (
    <nav aria-label="Menu principal" className="barre">
      {PAGES.map((p) => {
        const contenu = (
          <>
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {ICONES[p.page]}
            </svg>
            <span>{p.libelle}</span>
          </>
        );
        if (!p.pret) return <span key={p.page} className="navlink inactif" aria-disabled="true">{contenu}</span>;
        return (
          <Link key={p.page} href={p.href + q} className={`navlink${active === p.page ? " on" : ""}`} aria-current={active === p.page ? "page" : undefined}>
            {contenu}
          </Link>
        );
      })}
      {campagnes.length > 0 && <ChoixCampagne campagnes={campagnes} courante={courante} />}
    </nav>
  );
}
