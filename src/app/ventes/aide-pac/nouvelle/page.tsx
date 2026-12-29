import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { PageMessage } from "@/components/PageMessage";
import { exigerSession } from "@/lib/auth/session";
import { culturesAidePac } from "@/lib/calculs/ventes";
import { chargerCampagnes, choisirCampagne } from "@/lib/donnees/campagnes";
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
  const { courante, slugCourante: campagneSlug, liste, choisie } = choisirCampagne(toutes, slug, "vente");
  const { synthese } = courante ? await chargerContexteVente(courante) : { synthese: [] };
  const cultures = culturesAidePac(synthese);

  if (!courante || cultures.length === 0) {
    return (
      <PageMessage
        page="ventes"
        titre="Nouvelle aide PAC"
        message="Aucune culture avec une surface dans cette campagne."
        campagnes={liste} courante={campagneSlug} choisie={choisie}
      />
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
