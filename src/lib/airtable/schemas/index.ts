import { achats } from "./achats";
import { assolement } from "./assolement";
import { budgets, budgetValeurs } from "./budgets";
import { campagnes } from "./campagnes";
import { champs } from "./champs";
import { cultures } from "./cultures";
import { livraisons } from "./livraisons";
import { parcellaire } from "./parcellaire";
import { produits } from "./produits";
import { stockProduit } from "./stock-produit";
import { synthese } from "./synthese";
import { usages } from "./usages";
import { ventes } from "./ventes";

/** Schémas de LECTURE (tolérants), un par table. Les schémas d'écriture viendront avec les formulaires. */
export const SCHEMAS = {
  campagnes,
  cultures,
  parcellaire,
  champs,
  assolement,
  synthese,
  livraisons,
  ventes,
  achats,
  usages,
  produits,
  stockProduit,
  budgets,
  budgetValeurs,
} as const;

export type Campagne = ReturnType<typeof campagnes.lire>;
export type Culture = ReturnType<typeof cultures.lire>;
export type Parcelle = ReturnType<typeof parcellaire.lire>;
export type Champ = ReturnType<typeof champs.lire>;
export type LigneAssolement = ReturnType<typeof assolement.lire>;
export type LigneSynthese = ReturnType<typeof synthese.lire>;
export type Livraison = ReturnType<typeof livraisons.lire>;
export type Vente = ReturnType<typeof ventes.lire>;
export type Achat = ReturnType<typeof achats.lire>;
export type Usage = ReturnType<typeof usages.lire>;
export type Produit = ReturnType<typeof produits.lire>;
export type StockProduit = ReturnType<typeof stockProduit.lire>;
export type Budget = ReturnType<typeof budgets.lire>;
export type BudgetValeur = ReturnType<typeof budgetValeurs.lire>;
