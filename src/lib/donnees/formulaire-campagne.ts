import "server-only";
/**
 * Assistant « Nouvelle campagne » : lecture des propositions et écriture dans Airtable.
 * Contrôles et plans : src/lib/formulaires/campagne.ts (pur).
 *
 * Écriture en plusieurs requêtes, REJOUABLE : la campagne reste « À venir » (pas proposée dans le menu) jusqu'à la
 * dernière étape ; chaque étape relit la base et n'écrit que ce qui manque. Après une coupure, relancer l'assistant
 * reprend la même campagne, sans doublon.
 */
import { lire, lireParIds } from "@/lib/airtable/acces";
import { creerBrut, creerPlusieursBrut, modifierBrut, modifierPlusieursBrut, supprimerPlusieursBrut } from "@/lib/airtable/client";
import { TABLES } from "@/lib/airtable/fields";
import type { Campagne } from "@/lib/airtable/schemas";
import { achats as defAchats } from "@/lib/airtable/schemas/achats";
import { assolement as defAssolement } from "@/lib/airtable/schemas/assolement";
import { campagnes as defCampagnes } from "@/lib/airtable/schemas/campagnes";
import { champs as defChamps } from "@/lib/airtable/schemas/champs";
import { cultures as defCultures } from "@/lib/airtable/schemas/cultures";
import { parcellaire as defParcellaire } from "@/lib/airtable/schemas/parcellaire";
import { stockProduit as defStock } from "@/lib/airtable/schemas/stock-produit";
import { synthese as defSynthese } from "@/lib/airtable/schemas/synthese";
import type { ParcelleCalc } from "@/lib/calculs/admin";
import { campagnePrecedenteCourte, estClose, propositionsReport, type PropositionReport } from "@/lib/calculs/stock";
import {
  campagneAPreparer,
  culturesProposees,
  planChamps,
  planCloture,
  planReport,
  sourcesChamps,
  type ChampVoulu,
  type CultureProposee,
  type ReportVoulu,
  type SourceChamp,
} from "@/lib/formulaires/campagne";
import { chargerCampagnes } from "./campagnes";
import { chargerContexteUsage } from "./formulaire-usage";

const F = TABLES.campagnes.fields;
const FC = TABLES.champs.fields;
const FS = TABLES.synthese.fields;
const FA = TABLES.achats.fields;
const FP = TABLES.stockProduit.fields;

export type Preparation = {
  annee: number;
  nom: string;
  precedente: Campagne;
  existante?: Campagne;
  sources: SourceChamp[];
  parcelles: ParcelleCalc[];
  cultures: CultureProposee[];
  propositions: PropositionReport[];
};

/** Tout ce que l'assistant propose ; null s'il n'y a aucune campagne de départ. */
export async function preparerCampagne(): Promise<Preparation | null> {
  const cible = campagneAPreparer(await chargerCampagnes());
  if (!cible) return null;
  const { precedente, existante } = cible;
  const [precedents, dejaCrees, parcelles, cultures, synthesePrec, syntheseNouv, assolNouv, stock] = await Promise.all([
    lireParIds(defChamps, precedente.champs),
    lireParIds(defChamps, existante?.champs ?? []),
    lire(defParcellaire),
    lire(defCultures),
    lireParIds(defSynthese, precedente.synthese),
    lireParIds(defSynthese, existante?.synthese ?? []),
    lireParIds(defAssolement, existante?.assolement ?? []),
    chargerContexteUsage(precedente),
  ]);
  const ids = (l: readonly { culture?: string }[]) => new Set(l.flatMap((x) => (x.culture ? [x.culture] : [])));
  return {
    annee: cible.annee,
    nom: cible.nom,
    precedente,
    existante,
    sources: sourcesChamps(precedents, dejaCrees),
    parcelles,
    cultures: culturesProposees(cultures, ids(synthesePrec), ids([...syntheseNouv, ...assolNouv])),
    propositions: propositionsReport({ ...stock, campagne: { nom: precedente.nom, statut: precedente.statut } }),
  };
}

const relire = async (id: string) => (await lireParIds(defCampagnes, [id]))[0];

export async function ecrireCampagne(
  p: Preparation,
  voulu: { champs: readonly ChampVoulu[]; cultures: readonly string[]; reports: readonly ReportVoulu[] },
): Promise<void> {
  // 1. Campagne « À venir » tant que tout n'est pas écrit.
  let id = p.existante?.id;
  if (!id) {
    id = await creerBrut("campagnes", {
      [F.nom.id]: p.nom,
      [F.statut.id]: "À venir",
      [F.dateDeDebut.id]: `${p.annee - 1}-07-01`,
      [F.dateDeFin.id]: `${p.annee}-06-30`,
    });
  } else if (p.existante!.statut !== "À venir") await modifierBrut("campagnes", id, { [F.statut.id]: "À venir" });
  const campagne = await relire(id);

  // 2. Champs.
  const champs = planChamps(await lireParIds(defChamps, campagne.champs), voulu.champs);
  const champEcrit = (c: ChampVoulu) => ({ [FC.parcelles.id]: c.parcelles, [FC.surfacePacHa.id]: c.surfacePacHa });
  await creerPlusieursBrut("champs", champs.creer.map((c) => ({ [FC.nom.id]: c.nom, [FC.campagne.id]: [id], ...champEcrit(c) })));
  await modifierPlusieursBrut("champs", champs.modifier.map((m) => ({ id: m.id, champs: champEcrit(m.champ) })));

  // 3. Cultures = lignes Synthèse ; un assolement déjà saisi leur est rattaché.
  const [synthese, assolement, cultures] = await Promise.all([
    lireParIds(defSynthese, campagne.synthese),
    lireParIds(defAssolement, campagne.assolement),
    lire(defCultures),
  ]);
  const syntheseDe = new Map(synthese.flatMap((s) => (s.culture ? [[s.culture, s.id] as const] : [])));
  const nomCulture = new Map(cultures.map((c) => [c.id, c.nom?.trim() ?? ""]));
  const manquantes = voulu.cultures.filter((c) => !syntheseDe.has(c));
  const creees = await creerPlusieursBrut(
    "synthese",
    manquantes.map((c) => ({ [FS.cle.id]: `${nomCulture.get(c)}-${p.annee}`, [FS.campagne.id]: [id], [FS.culture.id]: [c] })),
  );
  manquantes.forEach((c, i) => syntheseDe.set(c, creees[i]));
  await modifierPlusieursBrut(
    "assolement",
    assolement
      .filter((a) => !a.synthese && a.culture && syntheseDe.has(a.culture))
      .map((a) => ({ id: a.id, champs: { [TABLES.assolement.fields.synthese.id]: [syntheseDe.get(a.culture!)!] } })),
  );

  // 4. Report de stock : Stock produit de la nouvelle campagne, puis une ligne « Report stock » par produit.
  const stocks = await lireParIds(defStock, campagne.stockProduit);
  const stockDe = new Map(stocks.flatMap((s) => (s.produit ? [[s.produit, s.id] as const] : [])));
  const sansStock = voulu.reports.filter((r) => !stockDe.has(r.produitId));
  const nouveaux = await creerPlusieursBrut(
    "stockProduit",
    sansStock.map((r) => ({ [FP.cle.id]: `${r.nom}-${p.annee}`, [FP.produit.id]: [r.produitId], [FP.campagne.id]: [id] })),
  );
  sansStock.forEach((r, i) => stockDe.set(r.produitId, nouveaux[i]));
  const lignes = (await lireParIds(defAchats, campagne.achats)).filter((a) => a.type === "Report stock");
  const plan = planReport(p.annee, lignes, voulu.reports.map((r) => ({ ...r, stockProduitId: stockDe.get(r.produitId)! })));
  const montants = (r: ReportVoulu) => ({
    [FA.quantite.id]: r.quantite,
    [FA.montantProduitEur.id]: r.valeurEur,
    [FA.totalFactureEur.id]: r.valeurEur,
  });
  await creerPlusieursBrut(
    "achats",
    plan.creer.map((r) => ({
      [FA.libelle.id]: r.nom,
      [FA.cleFacture.id]: r.cle,
      [FA.date.id]: `${p.annee - 1}-07-01`,
      [FA.campagne.id]: [id],
      [FA.type.id]: "Report stock",
      ...(r.famille && { [FA.famille.id]: r.famille }),
      [FA.stockProduit.id]: [r.stockProduitId],
      [FA.destination.id]: "Mis en stock",
      ...montants(r),
      [FA.note.id]: `Stock reporté de ${campagnePrecedenteCourte(p.nom)}.`,
    })),
  );
  await modifierPlusieursBrut("achats", plan.modifier.map((m) => ({ id: m.id, champs: montants(m.report) })));
  await supprimerPlusieursBrut("achats", plan.supprimer);

  // 5. Clôture de la campagne précédente (déjà terminée : son stock au 30/06 est celui de la base, on n'y touche pas).
  if (!estClose(p.precedente)) {
    const stocksPrec = await lireParIds(defStock, p.precedente.stockProduit);
    const achatsPrec = await lireParIds(defAchats, [...new Set(stocksPrec.flatMap((s) => s.achats))]);
    await modifierPlusieursBrut(
      "achats",
      planCloture(stocksPrec, achatsPrec, voulu.reports).map((x) => ({
        id: x.id,
        champs: { [FA.stockAu3006Qte.id]: x.quantite, [FA.stockAu3006Eur.id]: x.valeurEur },
      })),
    );
    await modifierBrut("campagnes", p.precedente.id, { [F.statut.id]: "Terminée" });
  }

  // 6. Tout est écrit : la campagne s'ouvre.
  await modifierBrut("campagnes", id, { [F.statut.id]: "En cours" });
}
