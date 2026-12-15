import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { slugNom } from "@/components/onglets";
import { exigerSession } from "@/lib/auth/session";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerChoixLivraison } from "@/lib/donnees/formulaire-livraison";
import { FormulaireLivraison } from "../_formulaire/FormulaireLivraison";
import { propsFormulaire } from "../_formulaire/props";
import { aujourdhui } from "@/lib/donnees/dates";

export default function PageNouvelleLivraison({ searchParams }: PageProps<"/livraisons/nouvelle">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/livraisons/nouvelle">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug, culture: slugCulture } = await searchParams;
  const toutes = await chargerCampagnes();
  const { courante, liste, choisie } = choisirCampagne(toutes, typeof slug === "string" ? slug : undefined, "livraison");
  const choix = courante ? await chargerChoixLivraison(courante) : [];
  const campagneSlug = courante?.nom ? slugCampagne(courante.nom) : undefined;

  if (!courante || choix.length === 0) {
    return (
      <div className="page livraisons">
        <BarreHaut active="livraisons" campagnes={liste} courante={campagneSlug} choisie={choisie} />
        <main className="contenu">
          <h1>Nouvelle livraison</h1>
          <p className="aucune">Aucune culture à livrer dans cette campagne.</p>
        </main>
      </div>
    );
  }

  // Culture proposée : l'onglet d'où l'on vient, sinon la première.
  const culture = choix.find((c) => slugNom(c.nom, c.cultureId) === slugCulture) ?? choix[0];
  return (
    <div className="page livraisons">
      <BarreHaut active="livraisons" campagnes={liste} courante={campagneSlug} choisie={choisie} />
      <FormulaireLivraison
        {...propsFormulaire(courante, choix)}
        initiale={{ cultureId: culture.cultureId, assolementId: "", date: aujourdhui() }}
      />
    </div>
  );
}
