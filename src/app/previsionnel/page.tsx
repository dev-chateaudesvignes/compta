import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { ChoixCompte } from "@/components/ChoixCompte";
import { Moulin } from "@/components/Moulin";
import { exigerSession } from "@/lib/auth/session";
import { chargerPrevisionnel } from "@/lib/donnees/budget";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { dateLongue } from "@/lib/donnees/dates";
import { EcranBudgets } from "./_budget/EcranBudgets";

export default function PagePrevisionnel({ searchParams }: PageProps<"/previsionnel">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/previsionnel">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug } = await searchParams;
  const toutes = await chargerCampagnes();
  const { courante: parDefaut, liste, choisie } = choisirCampagne(toutes, typeof slug === "string" ? slug : undefined);
  // Sans campagne choisie : celle « En cours », pas la dernière récoltée comme le compte réel.
  const courante = choisie ? parDefaut : (toutes.find((c) => c.statut === "En cours") ?? parDefaut);
  if (!courante?.nom) return null;
  const { base, colonnes, precedente, budgets } = await chargerPrevisionnel(courante, toutes);
  const campagne = slugCampagne(courante.nom);

  return (
    <div className="page">
      <BarreHaut active="synthese" campagnes={liste} courante={campagne} choisie={choisie} />
      <main className="contenu">
        <div className="entete-ligne">
          <div className="entete">
            <h1>Compte d&apos;exploitation prévisionnel {courante.nom}</h1>
            {courante.dateDeDebut && courante.dateDeFin && (
              <p>
                Exercice du {dateLongue(courante.dateDeDebut)} au {dateLongue(courante.dateDeFin)} · montants en euros
              </p>
            )}
          </div>
          <ChoixCompte actif="previsionnel" campagne={choisie ? campagne : undefined} />
        </div>
        <EcranBudgets campagne={campagne} nom={courante.nom} precedente={precedente} base={base} colonnes={colonnes} budgets={budgets} />
      </main>
    </div>
  );
}
