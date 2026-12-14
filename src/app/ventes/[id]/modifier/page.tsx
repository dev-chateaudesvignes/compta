import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerContexteVente, lireVente } from "@/lib/donnees/formulaire-vente";
import { culturesVente } from "../../_formulaire/cultures";
import { FormulaireVente } from "../../_formulaire/FormulaireVente";
import { liensVentes, versSaisie } from "../../_formulaire/props";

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
  const { liste } = choisirCampagne(toutes, campagne?.nom ? slugCampagne(campagne.nom) : undefined);

  // Une part d'aide PAC se modifie avec toute l'aide.
  if (v?.type === "Aides PAC" && v.numeroAidePac && /^PAC-\d{4}-\d+$/.test(v.numeroAidePac)) {
    redirect(`/ventes/aide-pac/${v.numeroAidePac}/modifier`);
  }

  if (!v || !campagne || v.type === "Aides PAC") {
    return (
      <div className="page ventes">
        <BarreHaut active="ventes" campagnes={liste} />
        <main className="contenu">
          <h1>Modifier la vente</h1>
          <p className="aucune">
            {!v ? "Cette vente n'existe plus." : "Cette vente n'est rattachée à aucune campagne ou à aucune aide : à vérifier dans Airtable."}
          </p>
          <Link href="/ventes" className="annuler">Retour aux ventes</Link>
        </main>
      </div>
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
