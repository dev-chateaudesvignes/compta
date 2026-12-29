import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { PageMessage } from "@/components/PageMessage";
import { exigerSession } from "@/lib/auth/session";
import { champPourFormulaire } from "@/lib/calculs/admin";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { lireChamps, lireParcelles } from "@/lib/donnees/formulaire-admin";
import { FormulaireChamp } from "../../../_formulaires/FormulaireChamp";

export default function PageModifierChamp({ params }: PageProps<"/admin/champs/[id]/modifier">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({ params }: { params: PageProps<"/admin/champs/[id]/modifier">["params"] }) {
  await exigerSession();
  const { id } = await params;
  const [toutes, parcelles, champs] = await Promise.all([chargerCampagnes(), lireParcelles(), lireChamps()]);
  const c = champs.find((x) => x.id === id);
  const campagne = toutes.find((k) => k.id === c?.campagne);
  const { liste } = choisirCampagne(toutes);
  if (!c || !campagne?.nom) {
    const message = !c ? "Ce champ n'existe plus." : "Ce champ n'est rattaché à aucune campagne : à vérifier dans Airtable.";
    return <PageMessage page="admin" retour={{ href: "/admin", texte: "Retour à l'admin" }} titre="Modifier le champ" message={message} campagnes={liste} />;
  }
  const slug = slugCampagne(campagne.nom);
  const s = champPourFormulaire(c);
  return (
    <div className="page admin">
      <BarreHaut active="admin" campagnes={liste} courante={slug} />
      <FormulaireChamp
        id={c.id}
        campagne={{ id: campagne.id, slug, nom: campagne.nom }}
        parcelles={parcelles}
        champs={champs}
        initiale={{ nom: s.nom, parcelles: [...s.parcelles], surfacePac: s.surfacePac }}
        retour={`/admin?campagne=${slug}&onglet=champs`}
      />
    </div>
  );
}
