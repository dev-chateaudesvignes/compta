import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { ChoixCompte } from "@/components/ChoixCompte";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { chargerCampagnes, choisirCampagne } from "@/lib/donnees/campagnes";
import { chargerHistorique } from "@/lib/donnees/historique";
import { EcranHistorique } from "./_historique/EcranHistorique";

export default function PageHistorique({ searchParams }: PageProps<"/historique">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/historique">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug } = await searchParams;
  const toutes = await chargerCampagnes();
  const { slugCourante, choisie } = choisirCampagne(toutes, slug);
  const campagne = choisie ? slugCourante : undefined;
  const historique = await chargerHistorique(toutes);

  return (
    <div className="page">
      {/* Toutes les campagnes sont affichées : pas de menu Campagne, mais les liens gardent celle qui était choisie. */}
      <BarreHaut active="synthese" campagnes={[]} courante={campagne} choisie={choisie} />
      <main className="contenu">
        <div className="entete-ligne">
          <div className="entete">
            <h1>Historique</h1>
            {historique.campagnes.length > 0 && (
              <p>
                Campagnes {historique.campagnes[0]} à {historique.campagnes.at(-1)} · montants en euros
              </p>
            )}
          </div>
          <ChoixCompte actif="historique" campagne={campagne} />
        </div>
        <EcranHistorique historique={historique} />
      </main>
    </div>
  );
}
