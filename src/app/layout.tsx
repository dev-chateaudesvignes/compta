import type { Metadata } from "next";
import { Atkinson_Hyperlegible } from "next/font/google";
import { modeAirtable } from "@/lib/airtable/base";
import { Suspense } from "react";
import { BoutonSignalement } from "./_signalement/BoutonSignalement";
import "./globals.css";

// Police très lisible (maquettes) : conçue pour les personnes qui voient mal.
const atkinson = Atkinson_Hyperlegible({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "Gestion ferme",
  description: "Suivi des dépenses, recettes et stocks de la ferme",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${atkinson.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {modeAirtable() === "test" && <div className="bandeau-test">MODE TEST</div>}
        {children}
        <Suspense>
          <BoutonSignalement />
        </Suspense>
      </body>
    </html>
  );
}
