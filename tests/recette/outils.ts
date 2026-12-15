/** Outils de la recette : faux Airtable (état, pannes) et gestes communs dans les formulaires. */
import { expect, test as base, type Page } from "@playwright/test";

const FAUX = `http://127.0.0.1:${process.env.RECETTE_PORT_FAUX ?? 3160}`;
const post = (chemin: string, corps: unknown = {}) => fetch(FAUX + chemin, { method: "POST", body: JSON.stringify(corps) }).then((r) => r.json());

export type Enr = { id: string; fields: Record<string, unknown> };
export type Ecriture = { methode: string; table: string; faute?: string; corps: unknown };
export type Faute = { method?: "POST" | "PATCH" | "DELETE" | "LECTURE"; table?: string; apres?: number; fois?: number; mode: "500" | "429" | "coupure" | "ecrit-puis-500" };

export const table = (nom: string): Promise<Enr[]> => fetch(`${FAUX}/_table/${encodeURIComponent(nom)}`).then((r) => r.json());
export const journal = (): Promise<Ecriture[]> => fetch(`${FAUX}/_journal`).then((r) => r.json());
export const fautes = (f: Faute[]) => post("/_fautes", f);
export const remettre = () => post("/_reset");
/** Base modifiée à la main (ou donnée de départ) : crée si `id` est absent. */
export const aLaMain = async (t: string, champs: Record<string, unknown>, id?: string): Promise<string> => (await post("/_modifier", { table: t, id, champs })).id;
export const trouver = async (t: string, champ: string, valeur: string) => (await table(t)).find((r) => r.fields[champ] === valeur)!;

/** Connexion une fois, base remise à neuf avant chaque test. */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, suite) => {
    await remettre();
    await connecter(page);
    await suite(page);
  },
});
let cookies: Awaited<ReturnType<ReturnType<Page["context"]>["cookies"]>> | null = null;
export async function connecter(page: Page) {
  if (cookies) return page.context().addCookies(cookies);
  await page.goto("/connexion");
  await page.getByLabel("Mot de passe").fill(process.env.APP_PASSWORD!);
  await page.getByRole("button", { name: "Entrer" }).click();
  await expect(page).not.toHaveURL(/connexion/);
  cookies = await page.context().cookies();
}
export { expect };

export const ouvrir = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
};
export const enregistrer = (page: Page) => page.getByRole("button", { name: /^Enregistrer/ });
export const bandeau = (page: Page) => page.locator(".bandeau-erreur");
export const fait = (page: Page) => page.locator(".fait h2");

/** Nouvelle facture d'une ligne « Frais généraux / MSA » répartie au prorata. */
export async function saisirAchat(page: Page, nom: string, montant = "100") {
  await page.getByLabel("Fournisseur / libellé").fill(nom);
  await page.getByRole("radio", { name: "Frais généraux" }).click();
  await page.getByLabel("Famille", { exact: true }).selectOption("MSA");
  await page.getByLabel("Libellé", { exact: true }).fill(nom);
  await page.getByLabel("Montant", { exact: true }).fill(montant);
  await page.getByLabel("Total de la facture").fill(montant);
}
export async function nouveauProduit(page: Page, nom: string) {
  await page.getByRole("button", { name: "Produit" }).click();
  await page.getByRole("button", { name: "+ Nouveau produit" }).click();
  await page.getByLabel("Nom du nouveau produit").fill(nom);
  await page.getByRole("button", { name: "Créer le produit" }).click();
}

/** Stock de départ : « TEST Urée » 2026 / 2027, 100 kg pour 200 € le 01/09/2026 (campagne « En cours »). */
export const PRODUIT = "TEST Urée";
export async function creerStock() {
  const campagne = await trouver("Campagnes", "Nom", "2026 / 2027");
  const produit = await aLaMain("Produits", { Nom: PRODUIT, Famille: "Engrais", Unité: "kg" });
  const stock = await aLaMain("Stock produit", { Clé: `${PRODUIT}-2027`, Produit: [produit], Campagne: [campagne.id] });
  const achat = await aLaMain("Achats", { Libellé: PRODUIT, Fournisseur: "TEST", "Clé facture": "2627-T01", Date: "2026-09-01", Campagne: [campagne.id], Type: "Intrants", Famille: "Engrais", "Stock produit": [stock], Quantité: 100, "Montant produit (€)": 200, "Total facture (€)": 200, Destination: "Mis en stock" });
  return { campagne, produit, stock, achat };
}
export async function saisirUsage(page: Page, quantite: string, cultures: string[] = ["Blé"], date = "2026-10-01") {
  await page.getByLabel("Date", { exact: true }).locator("visible=true").fill(date);
  await page.getByRole("button", { name: "Produit en stock" }).click();
  await page.getByLabel("Rechercher un produit").fill(PRODUIT);
  await page.getByRole("option", { name: new RegExp(PRODUIT) }).click();
  await page.getByLabel("Quantité sortie du stock", { exact: true }).fill(quantite);
  for (const c of cultures) await page.locator(".coche-culture").filter({ hasText: c }).click();
}
export const usagesDuStock = async (stock: string) => (await table("Usages")).filter((u) => (u.fields["Stock produit"] as string[] | undefined)?.includes(stock));
