import Link from "next/link";
import { Moulin } from "@/components/Moulin";
import { estClose } from "@/lib/calculs/stock";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { parametres, un } from "@/lib/url";
import { exigerSession } from "@/lib/auth/session";
import { chargerCampagnes, choisirCampagne } from "@/lib/donnees/campagnes";
import { chargerUsages } from "@/lib/donnees/usages";
import { EcranUsagesClient } from "./_usages/EcranUsagesClient";
import { alertesEcran, lireOnglet, lireTri } from "./_usages/vue";

export default function PageUsages({ searchParams }: PageProps<"/usages">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/usages">["searchParams"] }) {
  await exigerSession();
  const params = await searchParams;
  const toutes = await chargerCampagnes();
  const { courante, slugCourante: campagneSlug, liste, choisie } = choisirCampagne(toutes, params.campagne);
  const ecran = await chargerUsages(courante);
  const alertes = alertesEcran(ecran);
  // Campagne où ira la saisie : celle choisie, sinon la campagne logique à la date du jour.
  const cible = choisirCampagne(toutes, params.campagne, "usage").courante;

  return (
    <div className="page usages">
      <BarreHaut active="usages" campagnes={liste} courante={campagneSlug} choisie={choisie} />
      <main className="contenu">
        <div className="entete-ligne">
          <h1>Usages — campagne {courante?.nom ?? ""}</h1>
          {cible && !estClose(cible) ? (
            <Link href={`/usages/nouvel${parametres({ campagne: choisie && campagneSlug })}`} className="bouton-nouveau">
              <span aria-hidden="true" className="plus">+</span> Nouvel usage (sortie de stock)
            </Link>
          ) : (
            <span className="bouton-nouveau inactif" aria-disabled="true">
              <span aria-hidden="true" className="plus">+</span> Nouvel usage (sortie de stock)
            </span>
          )}
        </div>
        {alertes.map((a) => (
          <p key={a} className="alerte-usages">{a}</p>
        ))}
        <EcranUsagesClient
          // Nouvelle campagne = nouvel état (onglet, recherche, menu).
          key={campagneSlug}
          ecran={ecran}
          ongletInitial={lireOnglet(ecran, un(params.sorte))}
          rechercheInitiale={un(params.q) ?? ""}
          triInitial={lireTri(un(params.tri))}
        />
      </main>
    </div>
  );
}
