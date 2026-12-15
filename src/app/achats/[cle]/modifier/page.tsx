import Link from "next/link";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { achatPourFormulaire } from "@/lib/calculs/achats";
import { campagnesDuFormulaire, chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerContexteAchat, empreinteDe, lireFacture } from "@/lib/donnees/formulaire-achat";
import { FormulaireAchat } from "../../_formulaire/FormulaireAchat";
import { factureVersSaisie } from "../../_formulaire/lignes";

export default function PageModifierAchat({ params }: PageProps<"/achats/[cle]/modifier">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({ params }: { params: PageProps<"/achats/[cle]/modifier">["params"] }) {
  await exigerSession();
  const cle = decodeURIComponent((await params).cle);
  const [toutes, facture] = await Promise.all([chargerCampagnes(), lireFacture(cle)]);
  const campagne = toutes.find((c) => c.id === facture.campagneId);
  const { liste } = choisirCampagne(toutes, campagne?.nom ? slugCampagne(campagne.nom) : undefined);
  const ctx = campagne ? await chargerContexteAchat(campagne) : undefined;
  const existant = ctx ? achatPourFormulaire(cle, facture.lignes, facture.usages, ctx.synthese) : null;

  if (!campagne || !ctx || !existant || existant.estReport) {
    const message = !facture.lignes.length
      ? "Cet achat n'existe plus."
      : existant?.estReport
        ? "Un report de stock ne se modifie pas ici."
        : "Cet achat n'est rattaché à aucune campagne : à vérifier dans Airtable.";
    return (
      <div className="page achats">
        <BarreHaut active="achats" campagnes={liste} />
        <main className="contenu">
          <h1>Modifier l&apos;achat</h1>
          <p className="aucune">{message}</p>
          <Link href="/achats" className="annuler">Retour aux achats</Link>
        </main>
      </div>
    );
  }

  const slug = slugCampagne(campagne.nom!);
  const { entete, lignes } = factureVersSaisie(existant, facture.produitDeLigne);
  return (
    <div className="page achats">
      <BarreHaut active="achats" campagnes={liste} courante={slug} />
      <FormulaireAchat
        cle={cle}
        campagne={{ slug, nom: campagne.nom! }}
        campagnes={campagnesDuFormulaire(toutes, () => true)}
        depart={empreinteDe(facture)}
        cultures={ctx.cultures}
        produits={ctx.produits}
        entete={entete}
        lignes={lignes}
        retour={`/achats?campagne=${slug}`}
      />
    </div>
  );
}
