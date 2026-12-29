import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { PageMessage } from "@/components/PageMessage";
import { exigerSession } from "@/lib/auth/session";
import { versSaisie } from "@/lib/calculs/format";
import { aidePacPourFormulaire, culturesAidePac, NUMERO_AIDE_PAC } from "@/lib/calculs/ventes";
import { chargerCampagnes, choisirCampagne } from "@/lib/donnees/campagnes";
import { chargerContexteVente, lireAidePac } from "@/lib/donnees/formulaire-vente";
import { FormulaireAidePac } from "../../../_formulaire/FormulaireAidePac";
import { liensVentes } from "../../../_formulaire/props";

export default function PageModifierAidePac({ params }: PageProps<"/ventes/aide-pac/[numero]/modifier">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({ params }: { params: PageProps<"/ventes/aide-pac/[numero]/modifier">["params"] }) {
  await exigerSession();
  const numero = decodeURIComponent((await params).numero);
  const valide = NUMERO_AIDE_PAC.test(numero);
  const [toutes, aide] = await Promise.all([chargerCampagnes(), valide ? lireAidePac(numero) : undefined]);
  const campagne = toutes.find((c) => c.id === aide?.campagneId);
  const { liste } = choisirCampagne(toutes);

  if (!aide || aide.parts.length === 0 || !campagne) {
    return (
      <PageMessage
        page="ventes"
        titre="Modifier l'aide PAC"
        message={aide && aide.parts.length > 0 ? "Cette aide n'est rattachée à aucune campagne : à vérifier dans Airtable." : "Cette aide PAC n'existe plus."}
        retour={{ href: "/ventes", texte: "Retour aux ventes" }}
        campagnes={liste}
      />
    );
  }

  const { synthese, ventes } = await chargerContexteVente(campagne);
  const existante = aidePacPourFormulaire(numero, ventes, synthese);
  const { campagne: c, retour } = liensVentes(campagne, synthese);
  return (
    <div className="page ventes">
      <BarreHaut active="ventes" campagnes={liste} courante={c.slug} />
      <FormulaireAidePac
        numero={numero}
        campagne={c}
        retour={retour}
        cultures={culturesAidePac(synthese)}
        initiale={{
          date: existante.date.aVerifier ? "" : (existante.date.valeur ?? ""),
          montantEur: versSaisie(existante.montantEur),
          parts: Object.fromEntries(Object.entries(existante.saisies).map(([k, v]) => [k, versSaisie(v)])),
        }}
      />
    </div>
  );
}
