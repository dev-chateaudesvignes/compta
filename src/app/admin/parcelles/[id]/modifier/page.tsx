import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { parcellePourFormulaire } from "@/lib/calculs/admin";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { lireParcelles, OPTIONS_PARCELLE } from "@/lib/donnees/formulaire-admin";
import { FormulaireParcelle } from "../../../_formulaires/FormulaireParcelle";
import { PageMessage } from "../../../_formulaires/Message";

export default function PageModifierParcelle(props: PageProps<"/admin/parcelles/[id]/modifier">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu {...props} />
    </Suspense>
  );
}

async function Contenu({ params, searchParams }: PageProps<"/admin/parcelles/[id]/modifier">) {
  await exigerSession();
  const { id } = await params;
  const { campagne: slug } = await searchParams;
  const [toutes, parcelles] = await Promise.all([chargerCampagnes(), lireParcelles()]);
  const { courante, liste } = choisirCampagne(toutes, typeof slug === "string" ? slug : undefined);
  const campagneSlug = courante?.nom ? slugCampagne(courante.nom) : undefined;
  const p = parcelles.find((x) => x.id === id);
  if (!p) return <PageMessage titre="Modifier la parcelle" message="Cette parcelle n'existe plus." campagnes={liste} courante={campagneSlug} />;
  return (
    <div className="page admin">
      <BarreHaut active="admin" campagnes={liste} courante={campagneSlug} />
      <FormulaireParcelle id={p.id} initiale={parcellePourFormulaire(p)} options={OPTIONS_PARCELLE} retour={campagneSlug ? `/admin?campagne=${campagneSlug}` : "/admin"} />
    </div>
  );
}
