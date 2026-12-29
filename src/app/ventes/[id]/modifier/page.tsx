import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { PageMessage } from "@/components/PageMessage";
import { exigerSession } from "@/lib/auth/session";
import { versSaisie } from "@/lib/calculs/format";
import { NUMERO_AIDE_PAC } from "@/lib/calculs/ventes";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerContexteVente, lireVente } from "@/lib/donnees/formulaire-vente";
import { culturesVente } from "../../_formulaire/cultures";
import { FormulaireVente } from "../../_formulaire/FormulaireVente";
import { liensVentes } from "../../_formulaire/props";

export default function PageModifierVente({ params }: PageProps<"/ventes/[id]/modifier">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({ params }: { params: PageProps<"/ventes/[id]/modifier">["params"] }) {
  await exigerSession();
  const { id } = await params;
  const [toutes, v] = await Promise.all([chargerCampagnes(), lireVente(id)]);
  const campagne = toutes.find((c) => c.id === v?.campagneId);
  const { liste } = choisirCampagne(toutes);

  // Une part d'aide PAC se modifie avec toute l'aide.
  if (v?.type === "Aides PAC" && v.numeroAidePac && NUMERO_AIDE_PAC.test(v.numeroAidePac)) {
    redirect(`/ventes/aide-pac/${v.numeroAidePac}/modifier`);
  }

  if (!v || !campagne || v.type === "Aides PAC") {
    return (
      <PageMessage
        page="ventes"
        titre="Modifier la vente"
        message={!v ? "Cette vente n'existe plus." : "Cette vente n'est rattachée à aucune campagne ou à aucune aide : à vérifier dans Airtable."}
        retour={{ href: "/ventes", texte: "Retour aux ventes" }}
        campagnes={liste}
      />
    );
  }

  const { synthese } = await chargerContexteVente(campagne);
  const initiale: Record<string, string> = {
    type: v.type ?? "",
    syntheseId: v.synthese ?? "",
    date: v.date ?? "",
    quantiteT: versSaisie(v.quantiteNetteT),
    montantBrutEur: versSaisie(v.montantBrutEur),
    taxesEur: versSaisie(v.taxesEur),
    cotisationsEur: versSaisie(v.cotisationsEur),
  };
  return (
    <div className="page ventes">
      <BarreHaut active="ventes" campagnes={liste} courante={slugCampagne(campagne.nom!)} />
      <FormulaireVente id={v.id} {...liensVentes(campagne, synthese)} cultures={culturesVente(synthese, v.synthese)} initiale={initiale} />
    </div>
  );
}
