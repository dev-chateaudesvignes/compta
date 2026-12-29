import { Moulin } from "@/components/Moulin";
import { Suspense } from "react";
import { BarreHaut } from "@/components/BarreHaut";
import { exigerSession } from "@/lib/auth/session";
import { chargerAdmin } from "@/lib/donnees/admin";
import { chargerCampagnes, choisirCampagne } from "@/lib/donnees/campagnes";
import { un } from "@/lib/url";
import { EcranAdminClient } from "./_admin/EcranAdminClient";
import { lireLieuDit, lireOnglet, vueAdmin } from "./_admin/vue";

export default function PageAdmin({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<Moulin />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await exigerSession();
  const params = await searchParams;
  const toutes = await chargerCampagnes();
  const { courante, slugCourante: campagneSlug, liste, choisie } = choisirCampagne(toutes, params.campagne);
  const vue = vueAdmin(await chargerAdmin(courante, toutes));

  return (
    <div className="page admin">
      <BarreHaut active="admin" campagnes={liste} courante={campagneSlug} choisie={choisie} />
      <main className="contenu">
        <EcranAdminClient
          // Nouvelle campagne = nouvel état (onglet, lieu-dit, menu).
          key={campagneSlug}
          vue={vue}
          ongletInitial={lireOnglet(un(params.onglet))}
          lieuInitial={lireLieuDit(vue, un(params.lieu))}
          campagneSlug={campagneSlug}
        />
      </main>
    </div>
  );
}
