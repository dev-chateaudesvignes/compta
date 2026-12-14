import Link from "next/link";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { aidePacPourFormulaire, culturesAidePac } from "@/lib/calculs/ventes";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerContexteVente, lireAidePac } from "@/lib/donnees/formulaire-vente";
import { FormulaireAidePac } from "../../../_formulaire/FormulaireAidePac";
import { liensVentes, versSaisie } from "../../../_formulaire/props";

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
  const valide = /^PAC-\d{4}-\d+$/.test(numero);
  const [toutes, aide] = await Promise.all([chargerCampagnes(), valide ? lireAidePac(numero) : undefined]);
  const campagne = toutes.find((c) => c.id === aide?.campagneId);
  const { liste } = choisirCampagne(toutes, campagne?.nom ? slugCampagne(campagne.nom) : undefined);

  if (!aide || aide.parts.length === 0 || !campagne) {
    return (
      <div className="page ventes">
        <BarreHaut active="ventes" campagnes={liste} />
        <main className="contenu">
          <h1>Modifier l&apos;aide PAC</h1>
          <p className="aucune">
            {aide && aide.parts.length > 0 ? "Cette aide n'est rattachée à aucune campagne : à vérifier dans Airtable." : "Cette aide PAC n'existe plus."}
          </p>
          <Link href="/ventes" className="annuler">Retour aux ventes</Link>
        </main>
      </div>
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
