import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { lireChamps, lireParcelles } from "@/lib/donnees/formulaire-admin";
import { FormulaireChamp } from "../../_formulaires/FormulaireChamp";
import { PageMessage } from "../../_formulaires/Message";

export default function PageNouveauChamp({ searchParams }: PageProps<"/admin/champs/nouveau">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/admin/champs/nouveau">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug } = await searchParams;
  const [toutes, parcelles, champs] = await Promise.all([chargerCampagnes(), lireParcelles(), lireChamps()]);
  const { courante, liste } = choisirCampagne(toutes, typeof slug === "string" ? slug : undefined);
  const campagneSlug = courante?.nom ? slugCampagne(courante.nom) : undefined;
  if (!courante || !campagneSlug) return <PageMessage titre="Nouveau champ" message="Aucune campagne." campagnes={liste} />;
  return (
    <div className="page admin">
      <BarreHaut active="admin" campagnes={liste} courante={campagneSlug} />
      <FormulaireChamp
        campagne={{ id: courante.id, slug: campagneSlug, nom: courante.nom! }}
        parcelles={parcelles}
        champs={champs}
        initiale={{ nom: "", parcelles: [], surfacePac: "" }}
        retour={`/admin?campagne=${campagneSlug}&onglet=champs`}
      />
    </div>
  );
}
