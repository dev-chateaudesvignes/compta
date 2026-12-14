import Link from "next/link";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { aujourdhui } from "@/app/livraisons/_formulaire/props";
import { exigerSession } from "@/lib/auth/session";
import { estClose } from "@/lib/calculs/stock";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerContexteUsage } from "@/lib/donnees/formulaire-usage";
import { MESSAGE_CLOSE } from "@/lib/formulaires/usage";
import { FormulaireUsage } from "../_formulaire/FormulaireUsage";

export default function PageNouvelUsage({ searchParams }: PageProps<"/usages/nouvel">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/usages/nouvel">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug } = await searchParams;
  const { courante, liste } = choisirCampagne(await chargerCampagnes(), typeof slug === "string" ? slug : undefined);
  const campagneSlug = courante?.nom ? slugCampagne(courante.nom) : undefined;
  const retour = campagneSlug ? `/usages?campagne=${campagneSlug}` : "/usages";
  const ctx = courante && !estClose(courante) ? await chargerContexteUsage(courante) : undefined;

  if (!courante || !campagneSlug || !ctx || ctx.cultures.length === 0) {
    return (
      <div className="page usages">
        <BarreHaut active="usages" campagnes={liste} courante={campagneSlug} />
        <main className="contenu">
          <h1>Nouvel usage</h1>
          <p className="aucune">{courante && estClose(courante) ? MESSAGE_CLOSE : "Aucune culture dans cette campagne."}</p>
          <Link href={retour} className="annuler">Retour aux usages</Link>
        </main>
      </div>
    );
  }

  return (
    <div className="page usages">
      <BarreHaut active="usages" campagnes={liste} courante={campagneSlug} />
      <FormulaireUsage
        campagne={{ slug: campagneSlug, nom: courante.nom! }}
        cultures={ctx.cultures}
        donnees={{ stocks: ctx.stocks, achats: ctx.achats, usages: ctx.usages }}
        initiale={{ date: aujourdhui(), stockProduitId: null, quantite: "", mode: "pct", cochees: [], saisies: {} }}
        retour={retour}
      />
    </div>
  );
}
