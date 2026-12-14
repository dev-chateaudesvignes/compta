/**
 * Bug tracker en ligne de commande (agents testeur et correcteur, .claude/agents/).
 *
 *   npm run bugs -- lister [Nouveau|En cours|Résolu]
 *   npm run bugs -- creer --message "…" --contexte "…" [--details "…" | --details-fichier chemin] [--source auto|signalé] [--env test|prod]
 *   npm run bugs -- statut <recId> <Nouveau|En cours|Résolu> [--note "…"]
 *
 * Sortie JSON (lisible par un agent). Variables : BUG_TOKEN, BUG_BASE_ID (.env.local).
 */
import { readFileSync } from "node:fs";
import { changerStatut, creerSignalement, listerSignalements, type Statut } from "../../src/lib/bugs/signalements.ts";

const STATUTS: Statut[] = ["Nouveau", "En cours", "Résolu"];
const [commande, ...args] = process.argv.slice(2);

function option(nom: string): string | undefined {
  const i = args.indexOf(`--${nom}`);
  return i >= 0 ? args[i + 1] : undefined;
}

function statutValide(s: string | undefined): Statut {
  if (!s || !STATUTS.includes(s as Statut)) throw new Error(`Statut attendu : ${STATUTS.join(" | ")}`);
  return s as Statut;
}

async function main() {
  switch (commande) {
    case "lister": {
      const liste = await listerSignalements(args[0] ? statutValide(args[0]) : undefined);
      console.log(JSON.stringify(liste, null, 2));
      break;
    }
    case "creer": {
      const message = option("message");
      const contexte = option("contexte");
      if (!message || !contexte) throw new Error("--message et --contexte sont obligatoires");
      const fichier = option("details-fichier");
      const details = fichier ? readFileSync(fichier, "utf8") : option("details");
      const source = (option("source") ?? "auto") as "auto" | "signalé";
      const env = (option("env") ?? "test") as "test" | "prod";
      console.log(JSON.stringify(await creerSignalement({ message, contexte, details, source, environnement: env })));
      break;
    }
    case "statut": {
      const [id, statut] = args;
      await changerStatut(id, statutValide(statut), option("note"));
      console.log(JSON.stringify({ id, statut }));
      break;
    }
    default:
      throw new Error("Commande : lister | creer | statut (voir l'en-tête du script)");
  }
}

main().catch((e) => {
  console.error(JSON.stringify({ erreur: (e as Error).message }));
  process.exit(1);
});
