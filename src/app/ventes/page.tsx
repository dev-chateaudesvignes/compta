import { Moulin } from "@/components/Moulin";
import Link from "next/link";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { OngletsCulture } from "@/components/OngletsCulture";
import { slugNom, type OngletVue } from "@/components/onglets";
import { parametres } from "@/lib/url";
import { exigerSession } from "@/lib/auth/session";
import { resumeOnglet, sousTitreOnglet, type OngletVentes } from "@/lib/calculs/ventes";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerVentes } from "@/lib/donnees/ventes";
import { TableauVentes } from "./_ventes/TableauVentes";
import { ligneVue, ongletSansCulture, SLUG_SANS_CULTURE, type LigneVueVente } from "./_ventes/vue";

export default function PageVentes({ searchParams }: PageProps<"/ventes">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

type OngletComplet = OngletVue & { lignes: LigneVueVente[]; resume: string };

function complet(o: OngletVentes, slug: string): OngletComplet {
  return {
    slug,
    nom: o.nom.aVerifier ? { texte: "à vérifier", aVerifier: true } : { texte: o.nom.valeur ?? "", aVerifier: false },
    couleur: o.couleur,
    sousTitre: sousTitreOnglet(o),
    lignes: o.lignes.map(ligneVue),
    resume: resumeOnglet(o),
  };
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/ventes">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug, culture: slugChoisi } = await searchParams;
  const toutes = await chargerCampagnes();
  const { courante, liste, choisie } = choisirCampagne(toutes, typeof slug === "string" ? slug : undefined);
  const ecran = await chargerVentes(courante);

  const onglets = ecran.onglets.map((o) => complet(o, slugNom(o.nom.valeur, o.cultureId ?? o.syntheseId)));
  if (ecran.sansCulture.length > 0) onglets.push(complet(ongletSansCulture(ecran.sansCulture), SLUG_SANS_CULTURE));

  const cur = onglets.find((o) => o.slug === slugChoisi) ?? onglets[0];
  const campagneSlug = courante?.nom ? slugCampagne(courante.nom) : undefined;
  const lien = (o: OngletVue) => `/ventes?${campagneSlug ? `campagne=${campagneSlug}&` : ""}culture=${o.slug}`;

  return (
    <div className="page ventes">
      <BarreHaut active="ventes" campagnes={liste} courante={campagneSlug} choisie={choisie} />
      <main className="contenu">
        <div className="entete-ligne">
          <h1>Ventes — campagne {courante?.nom ?? ""}</h1>
          <div className="boutons-entete">
            <Link href={`/ventes/aide-pac/nouvelle${parametres({ campagne: choisie && campagneSlug })}`} className="bouton-nouveau secondaire">
              <span aria-hidden="true" className="plus">+</span> Aides PAC
            </Link>
            <Link
              href={`/ventes/nouvelle${parametres({ campagne: choisie && campagneSlug, culture: cur && cur.slug !== SLUG_SANS_CULTURE && cur.slug })}`}
              className="bouton-nouveau"
            >
              <span aria-hidden="true" className="plus">+</span> Nouvelle vente
            </Link>
          </div>
        </div>

        <OngletsCulture onglets={onglets} courant={cur} lien={lien} />

        {cur && (
          <section role="tabpanel" aria-labelledby="t-v" className="cadre-culture" style={{ borderColor: cur.couleur }}>
            <div className="titre-culture">
              <h2 id="t-v">Ventes de {cur.nom.texte}</h2>
              <span className={cur.resume.includes("à vérifier") ? "averif" : undefined}>{cur.resume}</span>
            </div>
            {cur.lignes.length === 0 ? (
              <p className="aucune">Aucune vente enregistrée pour cette culture.</p>
            ) : (
              <TableauVentes lignes={cur.lignes} couleur={cur.couleur} />
            )}
          </section>
        )}
      </main>
    </div>
  );
}
