/**
 * Bug tracker (base Airtable « farm_bug_tracker », table « Signalements ») : création, lecture, statut.
 * Utilisé par le logger de l'app (erreurs serveur, Source « auto ») et par les agents testeur / correcteur
 * (scripts/bugs/signalements.mts). Côté serveur ou script uniquement : jamais dans le navigateur.
 * Variables : BUG_TOKEN, BUG_BASE_ID (absentes = rien n'est envoyé, sans erreur).
 */
const API = "https://api.airtable.com/v0";
const TABLE = "Signalements";

export type Statut = "Nouveau" | "En cours" | "Résolu";
export type Source = "auto" | "signalé";
export type Environnement = "prod" | "test";

export type Signalement = {
  id: string;
  message: string;
  contexte: string;
  details: string;
  source?: Source;
  environnement?: Environnement;
  statut?: Statut;
  issueGithub?: string;
  creeLe?: string;
};

export const bugTrackerConfigure = () => !!process.env.BUG_TOKEN && !!process.env.BUG_BASE_ID;

async function appel(chemin: string, init: RequestInit = {}): Promise<unknown> {
  const token = process.env.BUG_TOKEN;
  const base = process.env.BUG_BASE_ID;
  if (!token || !base) throw new Error("BUG_TOKEN ou BUG_BASE_ID manquant");
  const res = await fetch(`${API}/${base}/${chemin}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Bug tracker : HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

type Brut = { id: string; fields: Record<string, unknown> };

const versSignalement = (r: Brut): Signalement => ({
  id: r.id,
  message: String(r.fields["Message"] ?? ""),
  contexte: String(r.fields["Contexte"] ?? ""),
  details: String(r.fields["Détails"] ?? ""),
  source: r.fields["Source"] as Source | undefined,
  environnement: r.fields["Environnement"] as Environnement | undefined,
  statut: r.fields["Statut"] as Statut | undefined,
  issueGithub: r.fields["Issue GitHub"] as string | undefined,
  creeLe: r.fields["Créé le"] as string | undefined,
});

const chaine = (s: string) => JSON.stringify(s);

/** Signalements (les plus anciens d'abord), filtrés par statut si donné. */
export async function listerSignalements(statut?: Statut): Promise<Signalement[]> {
  const out: Signalement[] = [];
  let offset: string | undefined;
  do {
    const r = (await appel(`${TABLE}/listRecords`, {
      method: "POST",
      body: JSON.stringify({
        pageSize: 100,
        sort: [{ field: "Créé le", direction: "asc" }],
        ...(statut && { filterByFormula: `{Statut}=${chaine(statut)}` }),
        ...(offset && { offset }),
      }),
    })) as { records: Brut[]; offset?: string };
    out.push(...r.records.map(versSignalement));
    offset = r.offset;
  } while (offset);
  return out;
}

/** Signalement encore ouvert (pas « Résolu ») avec le même message et le même contexte. */
async function ouvertIdentique(message: string, contexte: string): Promise<Signalement | undefined> {
  const r = (await appel(`${TABLE}/listRecords`, {
    method: "POST",
    body: JSON.stringify({
      maxRecords: 1,
      filterByFormula: `AND({Message}=${chaine(message)},{Contexte}=${chaine(contexte)},{Statut}!="Résolu")`,
    }),
  })) as { records: Brut[] };
  return r.records[0] && versSignalement(r.records[0]);
}

/**
 * Crée un signalement, sauf s'il en existe déjà un ouvert identique (même message, même contexte) :
 * renvoie alors celui-là (`nouveau: false`) et son statut. Message et contexte tronqués (champs d'une ligne).
 */
export async function creerSignalement(s: {
  message: string;
  contexte: string;
  details?: string;
  source: Source;
  environnement: Environnement;
}): Promise<{ id: string; nouveau: boolean; statut: Statut }> {
  const message = s.message.replace(/\s+/g, " ").trim().slice(0, 250);
  const contexte = s.contexte.replace(/\s+/g, " ").trim().slice(0, 250);
  const existant = await ouvertIdentique(message, contexte);
  if (existant) return { id: existant.id, nouveau: false, statut: existant.statut ?? "Nouveau" };
  const r = (await appel(TABLE, {
    method: "POST",
    body: JSON.stringify({
      records: [
        {
          fields: {
            Message: message,
            Contexte: contexte,
            "Détails": (s.details ?? "").slice(0, 90_000),
            Source: s.source,
            Environnement: s.environnement,
            Statut: "Nouveau",
          },
        },
      ],
    }),
  })) as { records: Brut[] };
  return { id: r.records[0].id, nouveau: true, statut: "Nouveau" };
}

/** Change le statut ; `note` est ajoutée à la fin des détails (date + texte). */
export async function changerStatut(id: string, statut: Statut, note?: string): Promise<void> {
  if (!/^rec[A-Za-z0-9]{14}$/.test(id)) throw new Error(`ID invalide : ${id}`);
  const fields: Record<string, unknown> = { Statut: statut };
  if (note) {
    const r = (await appel(`${TABLE}/${id}`)) as Brut;
    const avant = String(r.fields["Détails"] ?? "");
    fields["Détails"] = `${avant}\n\n--- ${new Date().toISOString().slice(0, 16).replace("T", " ")} (${statut})\n${note}`.trim();
  }
  await appel(`${TABLE}/${id}`, { method: "PATCH", body: JSON.stringify({ fields }) });
}

/** Environnement de l'app qui tourne : production Vercel = « prod », tout le reste = « test ». */
export const environnementCourant = (): Environnement => (process.env.VERCEL_ENV === "production" ? "prod" : "test");
