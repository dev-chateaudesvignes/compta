/** Outils partagés des tests de bout en bout (Playwright). */
import { expect, type Locator, type Page } from "@playwright/test";

/** État de session (cookie) après connexion : hors git (.gitignore). */
export const SESSION = "playwright/.auth/session.json";

export const echapper = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Espaces possibles entre deux morceaux d'un texte affiché (espace, insécable, fine insécable). */
export const ESP = "[\\s\\u00a0\\u202f]*";

/**
 * Nombre au format français, robuste aux espaces : « 102 588 » accepte espace, insécable ou fine
 * insécable (toLocaleString fr-FR met U+202F). `entier` = la cellule ne contient que ce texte.
 */
export function nombreFr(texte: string, { entier = false } = {}): RegExp {
  const corps = texte
    .trim()
    .split(/[\s  ]+/)
    .map(echapper)
    .join(ESP)
    // Signe moins : trait d'union ou « − » (U+2212).
    .replace(/^-/, "[-−]");
  return new RegExp(entier ? `^\\s*${corps}\\s*$` : corps);
}

/** Texte avec ses espaces normalisés (espaces fines et insécables → espace simple). */
export const espaces = (s: string) => s.replace(/[\s  ]+/g, " ").trim();

/** Nom de culture en regex, apostrophe droite ou typographique. */
export const nomRegex = (nom: string) => echapper(nom).replace(/'/g, "['’]");

/** Cellule attendue : « — » (vide), nombre français (« 16 % » compris), ou texte exact. */
export const cellule = (t: string): RegExp =>
  t === "—"
    ? /^\s*—\s*$/
    : /^-?[\d\s ,]+( %)?$/.test(t)
      ? nombreFr(t, { entier: true })
      : new RegExp(`^\\s*${nomRegex(t)}\\s*$`);

// ---------- Onglets culture (role="tab", aria-selected) ----------

export const onglets = (page: Page) => page.getByRole("tab");
export const onglet = (page: Page, nom: string) => page.getByRole("tab", { name: new RegExp(`^\\s*${nomRegex(nom)}`) });

export async function ouvrirOnglet(page: Page, nom: string) {
  await onglet(page, nom).click();
  await expect(onglet(page, nom)).toHaveAttribute("aria-selected", "true");
}

// ---------- Tableaux ----------

/** Tableau qui a une colonne d'en-tête `entete`. */
export const tableauAvec = (page: Page, entete: string | RegExp) =>
  page.getByRole("table").filter({ has: page.getByRole("columnheader", { name: entete }) });
/** Lignes de données (sans la ligne d'en-tête). */
export const lignes = (table: Locator) => table.getByRole("row").filter({ has: table.page().getByRole("cell") });
/** Ligne dont une cellule a exactement ce texte. */
export const ligneDe = (table: Locator, texteCellule: string) =>
  lignes(table).filter({ has: table.page().getByRole("cell", { name: texteCellule, exact: true }) });

// ---------- Garde-fous ----------

/** Les erreurs JavaScript du navigateur font échouer le test (écran qui « plante »). */
export function surveillerErreurs(page: Page) {
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  return erreurs;
}

export async function pasDePlantage(page: Page, erreurs: string[]) {
  await expect(page.getByText(/Application error|Unhandled Runtime Error|Something went wrong/i)).toHaveCount(0);
  expect(erreurs, "erreurs JavaScript dans le navigateur").toEqual([]);
}

/** Clic sur le titre de la page (h1) : ferme un menu ouvert comme le ferait l'utilisateur. */
export async function cliquerAilleurs(page: Page) {
  const titre = await page.getByRole("heading", { level: 1 }).boundingBox();
  await page.mouse.click(titre!.x + 10, titre!.y + titre!.height / 2);
}

/** Textes des éléments, espaces normalisés (pour comparer une liste entière d'un coup). */
export const textes = async (l: Locator) => (await l.allTextContents()).map(espaces);

/** Menu du haut (Synthèse, Livraisons, Ventes, Achats…). */
export const menuPrincipal = (page: Page) => page.getByRole("navigation", { name: "Menu principal" });
