import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { culturesAidePac } from "@/lib/calculs/ventes";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerContexteVente } from "@/lib/donnees/formulaire-vente";
import { FormulaireAidePac } from "../../_formulaire/FormulaireAidePac";
import { liensVentes } from "../../_formulaire/props";

export default function PageNouvelleAidePac({ searchParams }: PageProps<"/ventes/aide-pac/nouvelle">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/ventes/aide-pac/nouvelle">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug } = await searchParams;
  const toutes = await chargerCampagnes();
  const { courante, liste, choisie } = choisirCampagne(toutes, typeof slug === "string" ? slug : undefined, "vente");
  const campagneSlug = courante?.nom ? slugCampagne(courante.nom) : undefined;
  const { synthese } = courante ? await chargerContexteVente(courante) : { synthese: [] };
  const cultures = culturesAidePac(synthese);

  if (!courante || cultures.length === 0) {
    return (
      <div className="page ventes">
        <BarreHaut active="ventes" campagnes={liste} courante={campagneSlug} choisie={choisie} />
        <main className="contenu">
          <h1>Nouvelle aide PAC</h1>
          <p className="aucune">Aucune culture avec une surface dans cette campagne.</p>
        </main>
      </div>
    );
  }

  const { campagne, retour } = liensVentes(courante, synthese);
  return (
    <div className="page ventes">
      <BarreHaut active="ventes" campagnes={liste} courante={campagneSlug} choisie={choisie} />
      <FormulaireAidePac campagne={campagne} retour={retour} cultures={cultures} initiale={{ date: "", montantEur: "", parts: {} }} />
    </div>
  );
}
