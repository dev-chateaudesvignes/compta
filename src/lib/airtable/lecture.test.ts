import { describe, expect, it } from "vitest";
import { TABLES } from "./fields";
import { SCHEMAS } from "./schemas";
import { achats } from "./schemas/achats";
import { synthese } from "./schemas/synthese";
import { cultures } from "./schemas/cultures";
import { champ as c, definirTable } from "./lecture";

const A = TABLES.achats.fields;
const S = TABLES.synthese.fields;
const REC = "recAAAAAAAAAAAAAA";
const REC2 = "recBBBBBBBBBBBBBB";

describe("lecture tolérante", () => {
  it("lit un enregistrement complet sans rien à vérifier", () => {
    const a = achats.lire({
      id: REC,
      fields: {
        [A.libelle.id]: "Urée 46",
        [A.date.id]: "2024-03-12",
        [A.famille.id]: "Engrais",
        [A.campagne.id]: [REC2],
        [A.montantProduitEur.id]: 1234.56,
        [A.usages.id]: [REC, REC2],
      },
    });
    expect(a).toMatchObject({
      id: REC,
      libelle: "Urée 46",
      date: "2024-03-12",
      famille: "Engrais",
      campagne: REC2,
      montantProduitEur: 1234.56,
      usages: [REC, REC2],
      aVerifier: [],
    });
  });

  it("champs vides : undefined, listes vides, case décochée", () => {
    const a = achats.lire({ id: REC, fields: {} });
    expect(a.libelle).toBeUndefined();
    expect(a.campagne).toBeUndefined();
    expect(a.usages).toEqual([]);
    const cu = cultures.lire({ id: REC, fields: {} });
    expect(cu.affichee).toBe(false);
    expect(cu.mesuresDeLivraison).toEqual([]);
  });

  it("option de liste inconnue : retirée et à vérifier, le reste est lu", () => {
    const a = achats.lire({
      id: REC,
      fields: { [A.famille.id]: "Option ajoutée à la main", [A.libelle.id]: "X" },
    });
    expect(a.famille).toBeUndefined();
    expect(a.libelle).toBe("X");
    expect(a.aVerifier).toEqual([
      expect.objectContaining({ champ: "Famille", valeur: "Option ajoutée à la main" }),
    ]);
  });

  it("erreur de formule, nombre en texte, deux liens au lieu d'un : à vérifier", () => {
    const s = synthese.lire({
      id: REC,
      fields: {
        [S.resultatAvantImpots.id]: { error: "#ERROR!" },
        [S.rendementTHa.id]: { specialValue: "NaN" },
        [S.surfacePacHa.id]: "12,5",
        [S.campagne.id]: [REC, REC2],
        [S.nomCulture.id]: ["Blé"],
        [S.totalIntrants.id]: 100,
      },
    });
    expect(s.aVerifier.map((a) => a.champ).sort()).toEqual(
      ["Campagne", "Rendement (t/ha)", "Résultat avant impôts", "Surface PAC (ha)"].sort(),
    );
    expect(s.nomCulture).toBe("Blé");
    expect(s.totalIntrants).toBe(100);
    expect(s.campagne).toBeUndefined();
  });

  it("lookup d'une case décochée ([null]) = false", () => {
    expect(synthese.lire({ id: REC, fields: { [S.seLivre.id]: [null] } })).toMatchObject({ seLivre: false, aVerifier: [] });
    expect(synthese.lire({ id: REC, fields: { [S.seLivre.id]: [true] } }).seLivre).toBe(true);
  });

  it("ignore les champs inconnus de la réponse (champ ajouté à la main)", () => {
    const a = achats.lire({ id: REC, fields: { fldInconnu00000000: "x", [A.libelle.id]: "Y" } });
    expect(a.libelle).toBe("Y");
    expect(a.aVerifier).toEqual([]);
  });

  it("refuse à la compilation une clé absente de fields.ts", () => {
    // @ts-expect-error clé inexistante dans la table achats
    expect(() => definirTable("achats", { champInexistant: c.texte() })).toThrow();
  });
});

describe("couverture des schémas", () => {
  it.each(Object.keys(TABLES) as (keyof typeof TABLES)[])(
    "%s : chaque champ de fields.ts a son schéma de lecture",
    (table) => {
      const attendus = Object.keys(TABLES[table].fields).sort();
      const lus = Object.keys(SCHEMAS[table].schema.shape).sort();
      expect(lus).toEqual(attendus);
    },
  );
});
