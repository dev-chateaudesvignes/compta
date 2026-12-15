import { NextResponse, type NextRequest } from "next/server";
import { NOM_COOKIE, jetonValide } from "@/lib/auth/jeton";

// Première barrière : toute page demande une session valide, sauf /connexion.
// Les server actions doivent quand même appeler exigerSession() (cf. CLAUDE.md).
export async function proxy(request: NextRequest) {
  const connecte = await jetonValide(request.cookies.get(NOM_COOKIE)?.value);
  const surConnexion = request.nextUrl.pathname === "/connexion";

  if (!connecte && !surConnexion) {
    // Enregistrement avec une session expirée : pas de redirection, qui ferait perdre la saisie ; le formulaire affiche
    // « reconnectez-vous » (src/components/envoi.ts).
    if (request.headers.has("next-action")) return new NextResponse("Session expirée", { status: 401, headers: { "content-type": "text/plain; charset=utf-8" } });
    return NextResponse.redirect(new URL("/connexion", request.url));
  }
  if (connecte && surConnexion) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
