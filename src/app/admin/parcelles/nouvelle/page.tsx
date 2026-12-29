import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { chargerCampagnes, choisirCampagne } from "@/lib/donnees/campagnes";
import { OPTIONS_PARCELLE } from "@/lib/donnees/formulaire-admin";
import { FormulaireParcelle } from "../../_formulaires/FormulaireParcelle";

export default function PageNouvelleParcelle({ searchParams }: PageProps<"/admin/parcelles/nouvelle">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/admin/parcelles/nouvelle">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug, lieu } = await searchParams;
  const { slugCourante: campagneSlug, liste } = choisirCampagne(await chargerCampagnes(), slug);
  // Lieu-dit de l'écran d'où l'on vient (nom exact), sinon vide.
  const lieuDit = typeof lieu === "string" ? (OPTIONS_PARCELLE.lieuxDits.find((l) => l === lieu) ?? "") : "";
  return (
    <div className="page admin">
      <BarreHaut active="admin" campagnes={liste} courante={campagneSlug} />
      <FormulaireParcelle
        initiale={{ lieuDit, nouveauLieuDit: "", section: "", commune: "", surfacePac: "", surfaceCadastre: "", proprietaire: "", finDeBail: "" }}
        options={OPTIONS_PARCELLE}
        retour={campagneSlug ? `/admin?campagne=${campagneSlug}` : "/admin"}
      />
    </div>
  );
}
