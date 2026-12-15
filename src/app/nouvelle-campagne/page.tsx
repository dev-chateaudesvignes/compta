import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { estClose } from "@/lib/calculs/stock";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { preparerCampagne } from "@/lib/donnees/formulaire-campagne";
import { AssistantCampagne } from "./_assistant/AssistantCampagne";

export default function PageNouvelleCampagne() {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  await exigerSession();
  const [toutes, p] = await Promise.all([chargerCampagnes(), preparerCampagne()]);
  const { courante, liste } = choisirCampagne(toutes);
  return (
    <div className="page">
      <BarreHaut campagnes={liste} courante={courante?.nom ? slugCampagne(courante.nom) : undefined} />
      {p ? (
        <AssistantCampagne
          key={p.annee}
          annee={p.annee}
          nom={p.nom}
          precedente={p.precedente.nom ?? ""}
          cloture={!estClose(p.precedente)}
          sources={p.sources}
          parcelles={p.parcelles.map(({ id, section, lieuDit, surfacePacHa, aVerifier }) => ({ id, section, lieuDit, surfacePacHa, aVerifier }))}
          cultures={p.cultures}
          propositions={p.propositions}
        />
      ) : (
        <main className="contenu">
          <h1>Nouvelle campagne</h1>
          <p className="aucune">Aucune campagne à continuer.</p>
        </main>
      )}
    </div>
  );
}
