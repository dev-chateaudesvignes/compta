import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { campagnesDuFormulaire, chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerContexteAchat } from "@/lib/donnees/formulaire-achat";
import { FAMILLES_INTRANTS } from "@/lib/calculs/achats";
import { aujourdhui } from "@/lib/donnees/dates";
import { slugFiltre } from "../_achats/vue";
import { FormulaireAchat } from "../_formulaire/FormulaireAchat";
import { ligneVide } from "../_formulaire/lignes";

export default function PageNouvelAchat({ searchParams }: PageProps<"/achats/nouvel">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/achats/nouvel">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug, famille: slugFamille } = await searchParams;
  const toutes = await chargerCampagnes();
  const { courante, liste, choisie } = choisirCampagne(toutes, typeof slug === "string" ? slug : undefined, "achat");
  const campagneSlug = courante?.nom ? slugCampagne(courante.nom) : undefined;
  const ctx = courante ? await chargerContexteAchat(courante) : undefined;

  if (!courante || !campagneSlug || !ctx || ctx.cultures.length === 0) {
    return (
      <div className="page achats">
        <BarreHaut active="achats" campagnes={liste} courante={campagneSlug} choisie={choisie} />
        <main className="contenu">
          <h1>Nouvel achat</h1>
          <p className="aucune">Aucune culture dans cette campagne.</p>
        </main>
      </div>
    );
  }

  // Famille d'intrants de l'écran Achats d'où l'on vient (sinon Engrais).
  const famille = FAMILLES_INTRANTS.find((f) => slugFiltre(f) === slugFamille);
  const retour = `/achats?campagne=${campagneSlug}${famille && typeof slugFamille === "string" ? `&famille=${slugFamille}` : ""}`;
  return (
    <div className="page achats">
      <BarreHaut active="achats" campagnes={liste} courante={campagneSlug} choisie={choisie} />
      <FormulaireAchat
        campagne={{ slug: campagneSlug, nom: courante.nom! }}
        campagnes={campagnesDuFormulaire(toutes, () => true)}
        cultures={ctx.cultures}
        produits={ctx.produits}
        entete={{ date: aujourdhui(), fournisseur: "", numeroFacture: "", totalFacture: "" }}
        lignes={[ligneVide(ctx.cultures, "Intrants", famille)]}
        retour={retour}
      />
    </div>
  );
}
