import "server-only";
/**
 * Numéro donné par « plus grand existant + 1 » (clé de facture, N° de sortie, N° d'aide PAC) : deux enregistrements au
 * même moment peuvent recevoir le même. Après l'écriture, on relit qui porte le numéro ; s'il est partagé, on en change.
 * Le rang parmi les porteurs décale le suivant : deux envois simultanés ne retombent pas sur le même.
 */
export async function assurerUnique(o: {
  numero: string;
  /** Enregistrements de CET envoi. */
  miens: ReadonlySet<string>;
  porteurs: (numero: string) => Promise<readonly { id: string }[]>;
  /** Prochain numéro libre de la base. */
  suivant: () => Promise<string>;
  renumeroter: (numero: string) => Promise<void>;
}): Promise<string> {
  let { numero } = o;
  const premier = [...o.miens].sort()[0];
  for (let essai = 0; essai < 8; essai++) {
    const autres = (await o.porteurs(numero)).filter((r) => !o.miens.has(r.id));
    if (!autres.length) return numero;
    const rang = autres.filter((r) => r.id < premier).length;
    numero = decaler(await o.suivant(), rang);
    await o.renumeroter(numero);
  }
  throw new Error("Numéro toujours partagé après 8 essais");
}

/** « 2627-A007 » décalé de 2 → « 2627-A009 ». */
export const decaler = (numero: string, rang: number) =>
  numero.replace(/\d+$/, (n) => String(Number(n) + rang).padStart(n.length, "0"));
