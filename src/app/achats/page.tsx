import Link from "next/link";
import { Moulin } from "@/components/Moulin";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { exigerSession } from "@/lib/auth/session";
import { chargerAchats } from "@/lib/donnees/achats";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { parametres } from "@/lib/url";
import { EcranAchatsClient } from "./_achats/EcranAchatsClient";
import { allegerEcran, lireFiltre, lireOnglet, lireTri, stockVue } from "./_achats/vue";

export default function PageAchats({ searchParams }: PageProps<"/achats">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

const un = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Contenu({ searchParams }: { searchParams: PageProps<"/achats">["searchParams"] }) {
  await exigerSession();
  const params = await searchParams;
  const toutes = await chargerCampagnes();
  const { courante, liste, choisie } = choisirCampagne(toutes, un(params.campagne));
  const { ecran, stocks } = await chargerAchats(courante);
  const campagneSlug = courante?.nom ? slugCampagne(courante.nom) : undefined;

  return (
    <div className="page achats">
      <BarreHaut active="achats" campagnes={liste} courante={campagneSlug} choisie={choisie} />
      <main className="contenu">
        <div className="entete-ligne">
          <h1>Achats — campagne {courante?.nom ?? ""}</h1>
          {campagneSlug ? (
            <Link href={`/achats/nouvel${parametres({ campagne: choisie && campagneSlug, famille: un(params.famille) })}`} className="bouton-nouveau">
              <span aria-hidden="true" className="plus">+</span> Nouvel achat
            </Link>
          ) : (
            <span className="bouton-nouveau inactif" aria-disabled="true">
              <span aria-hidden="true" className="plus">+</span> Nouvel achat
            </span>
          )}
        </div>
        <EcranAchatsClient
          // Nouvelle campagne = nouvel état (filtre, recherche, menu).
          key={campagneSlug}
          ecran={allegerEcran(ecran)}
          stocks={Object.fromEntries(Object.entries(stocks).map(([f, t]) => [f, stockVue(t)]))}
          filtreInitial={lireFiltre(ecran, un(params.famille))}
          rechercheInitiale={un(params.q) ?? ""}
          triInitial={lireTri(un(params.tri))}
          ongletInitial={lireOnglet(un(params.vue))}
        />
      </main>
    </div>
  );
}
