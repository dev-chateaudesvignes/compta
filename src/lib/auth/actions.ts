"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logError } from "@/lib/logger";
import { echecConnexion, effacerEchecs, minutesDeBlocage } from "./essais-connexion";
import { configurationOk } from "./jeton";
import { fermerSession, ouvrirSession } from "./session";

export type EtatConnexion = { erreur?: string };

const schemaConnexion = z.strictObject({
  motDePasse: z.string().min(1),
});

const MSG_INDISPONIBLE = "Connexion impossible pour le moment. Réessayez plus tard.";

const msgBlocage = (minutes: number) =>
  `Trop d'essais. Attendez ${minutes} minute${minutes > 1 ? "s" : ""}, puis réessayez.`;

/** Adresse internet de l'appareil (Vercel écrit lui-même x-forwarded-for : elle ne peut pas être falsifiée). */
async function adresseInternet(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "inconnue";
}

function memeMotDePasse(saisi: string, attendu: string): boolean {
  // Comparaison à temps constant (on compare les empreintes, de même longueur).
  const a = createHash("sha256").update(saisi).digest();
  const b = createHash("sha256").update(attendu).digest();
  return timingSafeEqual(a, b);
}

export async function seConnecter(
  _etat: EtatConnexion,
  formData: FormData,
): Promise<EtatConnexion> {
  if (!configurationOk()) {
    logError("auth.seConnecter", new Error("APP_PASSWORD ou SESSION_SECRET manquant ou trop court"));
    return { erreur: MSG_INDISPONIBLE };
  }

  const saisie = schemaConnexion.safeParse({ motDePasse: formData.get("motDePasse") });
  if (!saisie.success) {
    return { erreur: "Tapez le mot de passe, puis appuyez sur « Entrer »." };
  }

  // Bloqué : même le bon mot de passe est refusé, sinon le blocage ne freinerait rien.
  const adresse = await adresseInternet();
  const attente = minutesDeBlocage(adresse);
  if (attente) return { erreur: msgBlocage(attente) };

  if (!memeMotDePasse(saisie.data.motDePasse, process.env.APP_PASSWORD!)) {
    echecConnexion(adresse); // compté avant l'attente : des essais en parallèle comptent tous
    await new Promise((r) => setTimeout(r, 1000)); // freine les essais en rafale
    const bloque = minutesDeBlocage(adresse);
    return { erreur: bloque ? msgBlocage(bloque) : "Ce n'est pas le bon mot de passe. Réessayez." };
  }

  effacerEchecs(adresse);
  if (!(await ouvrirSession())) {
    logError("auth.seConnecter", new Error("Impossible de signer le jeton de session"));
    return { erreur: MSG_INDISPONIBLE };
  }
  redirect("/");
}

export async function seDeconnecter(): Promise<void> {
  await fermerSession();
  redirect("/connexion");
}
