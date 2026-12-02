import { Suspense } from "react";
import { exigerSession } from "@/lib/auth/session";

export default function Accueil() {
  return (
    <Suspense>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  await exigerSession();
  return <main className="p-8 text-2xl">Gestion ferme — en reconstruction</main>;
}
