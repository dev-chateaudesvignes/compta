import { Moulin } from "@/components/Moulin";
import Link from "next/link";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { OngletsCulture } from "@/components/OngletsCulture";
import { parametres } from "@/lib/url";
import { exigerSession } from "@/lib/auth/session";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerLivraisons } from "@/lib/donnees/livraisons";
import { RendementParChamp } from "./_livraisons/RendementParChamp";
import { TableauLivraisons } from "./_livraisons/TableauLivraisons";
import {
  enTonnes,
  ligneVue,
  slugCulture,
  sommeCellules,
  SLUG_SANS_CULTURE,
  sousTitre,
  totalTexte,
  type Aff,
  type LigneVue,
  type OngletVue,
} from "./_livraisons/vue";

const ROUGE = "#A3231B";

export default function PageLivraisons({ searchParams }: PageProps<"/livraisons">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

type OngletComplet = OngletVue & {
  lignes: LigneVue[];
  total: Aff | null;
  rendement: React.ReactNode;
};

async function Contenu({ searchParams }: { searchParams: PageProps<"/livraisons">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug, culture: slugChoisi } = await searchParams;
  const toutes = await chargerCampagnes();
  const { courante, liste, choisie } = choisirCampagne(toutes, typeof slug === "string" ? slug : undefined);
  const { ecran, cultures } = await chargerLivraisons(courante);
  const culture = new Map(cultures.map((c) => [c.id, c]));

  const onglets: OngletComplet[] = ecran.onglets.map((o) => ({
    slug: slugCulture(o),
    nom: o.nom.aVerifier ? { texte: "à vérifier", aVerifier: true } : { texte: o.nom.valeur ?? "", aVerifier: false },
    couleur: o.couleur,
    sousTitre: sousTitre(o.nbBons, o.livreT),
    lignes: o.lignes.map((l) => ligneVue(l, culture.get(o.cultureId))),
    total: totalTexte(o.nbBons, o.poidsBrutKg, o.poidsNetKg),
    rendement: <RendementParChamp rendement={o.rendement} />,
  }));
  if (ecran.sansCulture.length > 0) {
    const l = ecran.sansCulture;
    const net = sommeCellules(l.map((x) => x.poidsNetKg));
    onglets.push({
      slug: SLUG_SANS_CULTURE,
      nom: { texte: "à vérifier", aVerifier: true },
      couleur: ROUGE,
      sousTitre: sousTitre(l.length, enTonnes(net)),
      lignes: l.map((x) => ligneVue(x, undefined)),
      total: totalTexte(l.length, sommeCellules(l.map((x) => x.poidsBrutKg)), net),
      rendement: null,
    });
  }

  const cur = onglets.find((o) => o.slug === slugChoisi) ?? onglets[0];
  const campagneSlug = courante?.nom ? slugCampagne(courante.nom) : undefined;
  const lien = (o: OngletVue) => `/livraisons?${campagneSlug ? `campagne=${campagneSlug}&` : ""}culture=${o.slug}`;
  const annee = courante?.anneeDeRecolte ?? courante?.nom ?? "";

  return (
    <div className="page livraisons">
      <BarreHaut active="livraisons" campagnes={liste} courante={campagneSlug} choisie={choisie} />
      <main className="contenu">
        <div className="entete-ligne">
          <h1>Livraisons {annee}</h1>
          <Link
            href={`/livraisons/nouvelle${parametres({ campagne: choisie && campagneSlug, culture: cur && cur.slug !== SLUG_SANS_CULTURE && cur.slug })}`}
            className="bouton-nouveau"
          >
            <span aria-hidden="true" className="plus">+</span> Nouvelle livraison
          </Link>
        </div>

        <OngletsCulture onglets={onglets} courant={cur} lien={lien} />

        {cur && (
          <section role="tabpanel" aria-labelledby="t-l" className="cadre-culture" style={{ borderColor: cur.couleur }}>
            <div className="titre-culture">
              <h2 id="t-l">Livraisons de {cur.nom.texte}</h2>
              {cur.total && <span className={cur.total.aVerifier ? "averif" : ""}>{cur.total.texte}</span>}
            </div>
            {cur.lignes.length === 0 ? (
              <p className="aucune">Aucune livraison enregistrée pour cette culture.</p>
            ) : (
              <TableauLivraisons lignes={cur.lignes} culture={cur.nom} couleur={cur.couleur} />
            )}
            {cur.rendement}
          </section>
        )}
      </main>
    </div>
  );
}
