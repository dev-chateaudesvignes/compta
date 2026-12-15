import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { TYPES_FORMULAIRE_VENTE } from "@/lib/calculs/ventes";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerContexteVente } from "@/lib/donnees/formulaire-vente";
import { aujourdhui } from "@/lib/donnees/dates";
import { culturesVente } from "../_formulaire/cultures";
import { FormulaireVente } from "../_formulaire/FormulaireVente";
import { liensVentes } from "../_formulaire/props";

export default function PageNouvelleVente({ searchParams }: PageProps<"/ventes/nouvelle">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/ventes/nouvelle">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug, culture: slugCulture } = await searchParams;
  const toutes = await chargerCampagnes();
  const { courante, liste, choisie } = choisirCampagne(toutes, typeof slug === "string" ? slug : undefined, "vente");
  const campagneSlug = courante?.nom ? slugCampagne(courante.nom) : undefined;
  const { synthese } = courante ? await chargerContexteVente(courante) : { synthese: [] };
  const cultures = culturesVente(synthese);

  if (!courante || cultures.length === 0) {
    return (
      <div className="page ventes">
        <BarreHaut active="ventes" campagnes={liste} courante={campagneSlug} choisie={choisie} />
        <main className="contenu">
          <h1>Nouvelle vente</h1>
          <p className="aucune">Aucune culture dans cette campagne.</p>
        </main>
      </div>
    );
  }

  const liens = liensVentes(courante, synthese);
  // Culture de l'onglet d'où l'on vient ; la Jachère ouvre directement sur « Paille / foin ».
  const depuis = cultures.find((c) => liens.retours[c.syntheseId]?.endsWith(`culture=${slugCulture}`));
  const culture = depuis ?? cultures.find((c) => c.seLivre) ?? cultures[0];
  const type = culture.seLivre ? TYPES_FORMULAIRE_VENTE[0] : TYPES_FORMULAIRE_VENTE[1];
  return (
    <div className="page ventes">
      <BarreHaut active="ventes" campagnes={liste} courante={campagneSlug} choisie={choisie} />
      <FormulaireVente {...liens} cultures={cultures} initiale={{ type, syntheseId: culture.syntheseId, date: aujourdhui() }} />
    </div>
  );
}
