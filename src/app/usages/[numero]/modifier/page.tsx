import Link from "next/link";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { lireParIds } from "@/lib/airtable/acces";
import { stockProduit as defStock } from "@/lib/airtable/schemas/stock-produit";
import { exigerSession } from "@/lib/auth/session";
import { estClose } from "@/lib/calculs/stock";
import { sortiePourFormulaire } from "@/lib/calculs/usages";
import { campagnesDuFormulaire, chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerContexteUsage, lireSortie } from "@/lib/donnees/formulaire-usage";
import { MESSAGE_CLOSE } from "@/lib/formulaires/usage";
import { FormulaireUsage } from "../../_formulaire/FormulaireUsage";

export default function PageModifierUsage({ params }: PageProps<"/usages/[numero]/modifier">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu params={params} />
    </Suspense>
  );
}

const qte = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 3, useGrouping: false });

async function Contenu({ params }: { params: PageProps<"/usages/[numero]/modifier">["params"] }) {
  await exigerSession();
  const demande = decodeURIComponent((await params).numero);
  const [toutes, usages] = await Promise.all([chargerCampagnes(), lireSortie(demande)]);
  // Ancienne sortie sans N° (« rec… ») : elle en reçoit un à sa première modification.
  const numero = usages[0]?.numeroSortie ?? demande;
  const stockId = usages.find((u) => u.stockProduit)?.stockProduit;
  const stock = stockId ? (await lireParIds(defStock, [stockId]))[0] : undefined;
  const campagne = toutes.find((c) => c.id === stock?.campagne);
  const { liste } = choisirCampagne(toutes, campagne?.nom ? slugCampagne(campagne.nom) : undefined);
  const ctx = campagne && !estClose(campagne) ? await chargerContexteUsage(campagne) : undefined;
  const sortie = ctx ? sortiePourFormulaire(numero, usages, ctx.cultures) : null;

  if (!campagne || !ctx || !sortie?.stockProduitId) {
    const message = !usages.length
      ? "Cet usage n'existe plus."
      : campagne && estClose(campagne)
        ? MESSAGE_CLOSE
        : "Cet usage n'est rattaché à aucun stock de campagne : à vérifier dans Airtable.";
    return (
      <div className="page usages">
        <BarreHaut active="usages" campagnes={liste} />
        <main className="contenu">
          <h1>Modifier l&apos;usage</h1>
          <p className="aucune">{message}</p>
          <Link href="/usages" className="annuler">Retour aux usages</Link>
        </main>
      </div>
    );
  }

  const slug = slugCampagne(campagne.nom!);
  return (
    <div className="page usages">
      <BarreHaut active="usages" campagnes={liste} courante={slug} />
      <FormulaireUsage
        numero={numero}
        campagne={{ slug, nom: campagne.nom! }}
        campagnes={campagnesDuFormulaire(toutes, (c) => !estClose(c))}
        cultures={ctx.cultures}
        donnees={{ stocks: ctx.stocks, achats: ctx.achats, usages: ctx.usages }}
        initiale={{
          date: sortie.date ?? "",
          stockProduitId: sortie.stockProduitId,
          quantite: sortie.quantite === null ? "" : qte(sortie.quantite),
          mode: sortie.mode,
          cochees: sortie.cochees,
          saisies: Object.fromEntries(Object.entries(sortie.saisies).map(([id, x]) => [id, qte(x)])),
        }}
        retour={`/usages?campagne=${slug}`}
      />
    </div>
  );
}
