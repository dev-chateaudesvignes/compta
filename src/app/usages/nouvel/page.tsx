import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { PageMessage } from "@/components/PageMessage";
import { aujourdhui } from "@/lib/donnees/dates";
import { exigerSession } from "@/lib/auth/session";
import { estClose } from "@/lib/calculs/stock";
import { campagnesDuFormulaire, chargerCampagnes, choisirCampagne } from "@/lib/donnees/campagnes";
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
  const toutes = await chargerCampagnes();
  const { courante, slugCourante: campagneSlug, liste, choisie } = choisirCampagne(toutes, slug, "usage");
  const retour = campagneSlug ? `/usages?campagne=${campagneSlug}` : "/usages";
  const ctx = courante && !estClose(courante) ? await chargerContexteUsage(courante) : undefined;

  if (!courante || !campagneSlug || !ctx || ctx.cultures.length === 0) {
    return (
      <PageMessage
        page="usages"
        titre="Nouvel usage"
        message={courante && estClose(courante) ? MESSAGE_CLOSE : "Aucune culture dans cette campagne."}
        retour={{ href: retour, texte: "Retour aux usages" }}
        campagnes={liste} courante={campagneSlug} choisie={choisie}
      />
    );
  }

  return (
    <div className="page usages">
      <BarreHaut active="usages" campagnes={liste} courante={campagneSlug} choisie={choisie} />
      <FormulaireUsage
        campagne={{ slug: campagneSlug, nom: courante.nom! }}
        campagnes={campagnesDuFormulaire(toutes, (c) => !estClose(c))}
        cultures={ctx.cultures}
        donnees={{ stocks: ctx.stocks, achats: ctx.achats, usages: ctx.usages }}
        initiale={{ date: aujourdhui(), stockProduitId: null, quantite: "", mode: "pct", cochees: [], saisies: {} }}
        retour={retour}
      />
    </div>
  );
}
