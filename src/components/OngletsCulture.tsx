import Link from "next/link";
import type { OngletVue } from "./onglets";

/** Onglets culture (Livraisons, Ventes) : un lien par culture, l'onglet choisi est dans l'URL. */
export function OngletsCulture({
  onglets,
  courant,
  lien,
}: {
  onglets: OngletVue[];
  courant: OngletVue | undefined;
  lien: (o: OngletVue) => string;
}) {
  return (
    <div role="tablist" aria-label="Choisir la culture" className="onglets-culture">
      {onglets.map((o) => {
        const on = o === courant;
        return (
          <Link
            key={o.slug}
            role="tab"
            aria-selected={on}
            href={lien(o)}
            scroll={false}
            className={`ctab${on ? " on" : ""}`}
            style={{ "--c": o.couleur } as React.CSSProperties}
          >
            <span className={`ctab-nom${o.nom.aVerifier ? " averif" : ""}`}>
              <span className="pastille" />
              {o.nom.texte}
            </span>
            <span className="ctab-sous">{o.sousTitre}</span>
          </Link>
        );
      })}
    </div>
  );
}
