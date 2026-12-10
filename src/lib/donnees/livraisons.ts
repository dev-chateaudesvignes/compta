import "server-only";
/**
 * Données de l'écran Livraisons pour une campagne : lit Airtable (par ID) et prépare les entrées de
 * `construireLivraisons` (src/lib/calculs/livraisons.ts). Rien ne plante si un lien manque :
 * - livraisons = celles liées aux lignes Synthèse de la campagne + celles liées à son assolement ;
 * - culture d'une livraison = `Synthèse.Culture` de sa ligne Synthèse (absente = « à vérifier ») ;
 * - nom du champ d'une ligne d'assolement = `Champs.Nom` du champ lié.
 */
import { lire, lireParIds } from "@/lib/airtable/acces";
import type { Campagne } from "@/lib/airtable/schemas";
import { assolement as defAssolement } from "@/lib/airtable/schemas/assolement";
import { champs as defChamps } from "@/lib/airtable/schemas/champs";
import { cultures as defCultures } from "@/lib/airtable/schemas/cultures";
import { livraisons as defLivraisons } from "@/lib/airtable/schemas/livraisons";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import {
  construireLivraisons,
  type AssolementCalc,
  type CultureCalc,
  type EcranLivraisons,
  type LivraisonCalc,
} from "@/lib/calculs/livraisons";

export type DonneesLivraisons = { ecran: EcranLivraisons; cultures: CultureCalc[] };

export async function chargerLivraisons(campagne: Campagne | undefined): Promise<DonneesLivraisons> {
  const [cultures, lignesSynthese, lignesAssolement] = await Promise.all([
    lire(defCultures),
    campagne ? lireParIds(defSynthese, campagne.synthese) : [],
    campagne ? lireParIds(defAssolement, campagne.assolement) : [],
  ]);

  const idsLivraisons = [...lignesSynthese.flatMap((s) => s.livraisons), ...lignesAssolement.flatMap((a) => a.livraisons)];
  const idsChamps = lignesAssolement.flatMap((a) => (a.champ ? [a.champ] : []));
  const [livraisons, champs] = await Promise.all([
    lireParIds(defLivraisons, idsLivraisons),
    lireParIds(defChamps, idsChamps),
  ]);

  const cultureDeSynthese = new Map(lignesSynthese.map((s) => [s.id, s.culture]));
  const nomDuChamp = new Map(champs.map((c) => [c.id, c.nom]));

  const entreeLivraisons: LivraisonCalc[] = livraisons.map((l) => {
    const { synthese, ...reste } = l;
    return { ...reste, cultureId: synthese ? cultureDeSynthese.get(synthese) : undefined };
  });
  const entreeAssolement: AssolementCalc[] = lignesAssolement.map((a) => ({
    ...a,
    nomChamp: a.champ ? nomDuChamp.get(a.champ) : undefined,
  }));

  const ecran = construireLivraisons({ cultures, livraisons: entreeLivraisons, assolement: entreeAssolement });
  return { ecran, cultures };
}
