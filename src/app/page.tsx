import { Moulin } from "@/components/Moulin";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { ChoixCompte } from "@/components/ChoixCompte";
import { lireParIds } from "@/lib/airtable/acces";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import { exigerSession } from "@/lib/auth/session";
import { construireCompte } from "@/lib/calculs/synthese";
import { chargerCampagnes, choisirCampagne, slugCampagne } from "@/lib/donnees/campagnes";
import { dateLongue } from "@/lib/donnees/dates";
import { TableauSynthese } from "./_synthese/TableauSynthese";

export default function PageSynthese({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  await exigerSession();
  const { campagne: slug } = await searchParams;
  const toutes = await chargerCampagnes();
  const { courante, liste, choisie } = choisirCampagne(toutes, typeof slug === "string" ? slug : undefined);
  const lignes = courante ? await lireParIds(defSynthese, courante.synthese) : [];
  const compte = construireCompte(lignes, courante ?? { aVerifier: [] });

  return (
    <div className="page">
      <BarreHaut active="synthese" campagnes={liste} courante={courante?.nom ? slugCampagne(courante.nom) : undefined} choisie={choisie} />
      <main className="contenu">
        <div className="entete-ligne">
        <div className="entete">
          <h1>Compte d&apos;exploitation {courante?.nom ?? ""}</h1>
          {courante?.dateDeDebut && courante.dateDeFin && (
            <p>
              Exercice du {dateLongue(courante.dateDeDebut)} au {dateLongue(courante.dateDeFin)} · montants en euros
            </p>
          )}
        </div>
        <ChoixCompte actif="reel" campagne={courante?.nom && choisie ? slugCampagne(courante.nom) : undefined} />
        </div>
        <TableauSynthese compte={compte} />
      </main>
    </div>
  );
}
