import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { PageMessage } from "@/components/PageMessage";
import { exigerSession } from "@/lib/auth/session";
import { chargerCampagnes, choisirCampagne } from "@/lib/donnees/campagnes";
import { lireChamps, lireParcelles } from "@/lib/donnees/formulaire-admin";
import { FormulaireChamp } from "../../_formulaires/FormulaireChamp";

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
  const { courante, slugCourante: campagneSlug, liste } = choisirCampagne(toutes, slug);
  if (!courante || !campagneSlug) return <PageMessage page="admin" retour={{ href: "/admin", texte: "Retour à l'admin" }} titre="Nouveau champ" message="Aucune campagne." campagnes={liste} />;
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
