import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { PageMessage } from "@/components/PageMessage";
import { exigerSession } from "@/lib/auth/session";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { chargerChoixLivraison, lireLivraison } from "@/lib/donnees/formulaire-livraison";
import { nombreVersSaisie } from "@/lib/formulaires/livraison";
import { MESURES, type CleChampLivraison } from "@/lib/calculs/livraisons";
import { FormulaireLivraison } from "../../_formulaire/FormulaireLivraison";
import { propsFormulaire } from "../../_formulaire/props";

export default function PageModifierLivraison({ params }: PageProps<"/livraisons/[id]/modifier">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu params={params} />
    </Suspense>
  );
}

const NOMBRES: CleChampLivraison[] = ["poidsBrutKg", "impuretesPct", "poidsNetKg", "humiditePct", ...Object.values(MESURES).filter((k) => k !== "variete")];

async function Contenu({ params }: { params: PageProps<"/livraisons/[id]/modifier">["params"] }) {
  await exigerSession();
  const { id } = await params;
  const [toutes, l] = await Promise.all([chargerCampagnes(), lireLivraison(id)]);
  const campagne = toutes.find((c) => c.id === l?.campagneId);
  const { liste } = choisirCampagne(toutes);

  if (!l || !campagne) {
    return (
      <PageMessage
        page="livraisons"
        titre="Modifier la livraison"
        message={l ? "Cette livraison n'est rattachée à aucune campagne : à vérifier dans Airtable." : "Cette livraison n'existe plus."}
        retour={{ href: "/livraisons", texte: "Retour aux livraisons" }}
        campagnes={liste}
      />
    );
  }

  const choix = await chargerChoixLivraison(campagne, l.cultureId);
  const initiale: Record<string, string> = {
    cultureId: l.cultureId ?? "",
    assolementId: l.assolement ?? "",
    date: l.date ?? "",
    numeroBl: l.numeroBl ?? "",
    variete: l.variete ?? "",
    observations: l.observations ?? "",
  };
  for (const k of NOMBRES) initiale[k] = nombreVersSaisie((l as Record<string, unknown>)[k] as number | undefined);

  return (
    <div className="page livraisons">
      <BarreHaut active="livraisons" campagnes={liste} courante={slugCampagne(campagne.nom!)} />
      <FormulaireLivraison id={l.id} {...propsFormulaire(campagne, choix)} initiale={initiale} />
    </div>
  );
}
