"use client";
/**
 * Budgets prévisionnels (Main.dc.html) : un onglet par budget, cases tapées en noir, valeurs proposées en gris. Les
 * modifications non enregistrées sont gardées par budget, même en changeant d'onglet ou de campagne.
 */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { TableauSynthese } from "@/app/_synthese/TableauSynthese";
import { ConfirmerSuppression } from "@/components/ConfirmerSuppression";
import { appeler } from "@/components/envoi";
import { aActualiser, baseFigee, CASE_TSA, cleCase, construireBudget, POSTE_PRIX, POSTE_RENDEMENT, POSTE_TSA, posteDeLigne, type BaseBudget, type ColonneBudget } from "@/lib/calculs/budget";
import { nombreFr } from "@/lib/calculs/format";
import { lireNombreFr } from "@/lib/calculs/livraisons";
import type { Ligne } from "@/lib/calculs/synthese";
import type { Budget } from "@/lib/donnees/budget";
import type { ErreursBudget } from "@/lib/formulaires/budget";
import { actualiserBudgetAction, creerBudgetAction, enregistrerBudgetAction, supprimerBudgetAction, type ResultatBudget, type ResultatCreation } from "../actions";

/** Modifications d'un budget pas encore enregistrées. */
type Brouillon = { nom?: string; cases: Record<string, string> };
const RIEN: Brouillon = { cases: {} };
const enTexte = (n: number | undefined) => (n === undefined ? "" : n.toLocaleString("fr-FR", { maximumFractionDigits: 2 }));

export function EcranBudgets({ campagne, nom: nomCampagne, precedente, base: baseDuJour, colonnes, budgets }: {
  campagne: string;
  nom: string;
  /** Campagne d'où viennent les valeurs grises ; absente = rien n'est proposé. */
  precedente?: string;
  base: BaseBudget;
  colonnes: ColonneBudget[];
  budgets: Budget[];
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [actifs, setActifs] = useState<Record<string, string>>({});
  const [brouillons, setBrouillons] = useState<Record<string, Brouillon>>({});
  const [erreurs, setErreurs] = useState<Record<string, ErreursBudget>>({});
  const [bandeau, setBandeau] = useState<string | null>(null);
  const [enregistre, setEnregistre] = useState<string | null>(null);
  const [aSupprimer, setASupprimer] = useState<Budget | null>(null);
  const [aRafraichir, setARafraichir] = useState<Budget | null>(null);
  const premierEssai = useRef<number | null>(null);

  const rang = Math.max(0, budgets.findIndex((b) => b.id === actifs[campagne]) + 1 || budgets.length) - 1;
  const budget = budgets[rang] as Budget | undefined;
  const brouillon = (budget && brouillons[budget.id]) ?? RIEN;
  const err = (budget && erreurs[budget.id]) ?? {};
  const modifie = (id: string) => {
    const b = brouillons[id];
    return !!b && (b.nom !== undefined || Object.keys(b.cases).length > 0);
  };

  // Saisie pas enregistrée : le navigateur demande avant de fermer ou de recharger la page.
  const nonEnregistre = Object.keys(brouillons).some(modifie);
  useEffect(() => {
    if (!nonEnregistre) return;
    const prevenir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", prevenir);
    return () => window.removeEventListener("beforeunload", prevenir);
  }, [nonEnregistre]);

  const fige = budget?.fige;
  const base = useMemo(() => (fige ? baseFigee(fige, colonnes) : baseDuJour), [fige, colonnes, baseDuJour]);
  const compte = useMemo(() => {
    const valeurs: Record<string, number> = { ...budget?.valeurs };
    for (const [cle, texte] of Object.entries(brouillon.cases)) {
      const n = lireNombreFr(texte);
      if (n === null) delete valeurs[cle]; // vide ou illisible : la valeur grise compte
      else valeurs[cle] = n;
    }
    return construireBudget(base, valeurs);
  }, [base, budget, brouillon]);

  const oublier = () => {
    setBandeau(null);
    setEnregistre(null);
  };
  const choisir = (id: string) => {
    oublier();
    setActifs((a) => ({ ...a, [campagne]: id }));
  };
  const changer = (b: Budget, f: (avant: Brouillon) => Brouillon) => {
    setEnregistre(null);
    setBrouillons((x) => ({ ...x, [b.id]: f(x[b.id] ?? RIEN) }));
  };
  const changerCase = (b: Budget, cle: string, texte: string) => {
    setErreurs((x) => {
      const cases = { ...x[b.id]?.cases };
      delete cases[cle];
      return { ...x, [b.id]: { ...x[b.id], cases } };
    });
    changer(b, (avant) => {
      const cases = { ...avant.cases, [cle]: texte };
      if (texte === enTexte(b.valeurs[cle])) delete cases[cle]; // comme avant : plus rien à enregistrer
      return { ...avant, cases };
    });
  };

  function nouveau() {
    if (enCours) return;
    oublier();
    const dernier = budgets.at(-1);
    if (dernier && modifie(dernier.id)) return setBandeau(`Enregistrez d'abord « ${brouillons[dernier.id]?.nom ?? dernier.nom} » : le nouveau budget en est une copie.`);
    demarrer(async () => {
      const reprise = premierEssai.current === null ? undefined : { ecouleMs: Date.now() - premierEssai.current };
      premierEssai.current ??= Date.now();
      const r = await appeler<ResultatCreation>(
        () => creerBudgetAction({ campagne, connus: budgets.map((b) => b.id), reprise }),
        (message) => ({ ok: false, message }),
      );
      demarrer(() => {
        if (!r.ok) return setBandeau(r.message);
        premierEssai.current = null;
        setActifs((a) => ({ ...a, [campagne]: r.id }));
        router.refresh();
      });
    });
  }

  function enregistrer(b: Budget) {
    if (enCours) return;
    oublier();
    demarrer(async () => {
      const r = await appeler<ResultatBudget>(
        () => enregistrerBudgetAction({ id: b.id, saisie: { nom: brouillon.nom ?? b.nom, cases: brouillon.cases } }),
        (message) => ({ ok: false, erreurs: {}, bandeau: message }),
      );
      demarrer(() => {
        setErreurs((x) => ({ ...x, [b.id]: r.ok ? {} : r.erreurs }));
        if (!r.ok) {
          setBandeau(r.bandeau);
          return window.scrollTo({ top: 0, behavior: "smooth" });
        }
        setEnregistre(b.id);
        setBrouillons((x) => ({ ...x, [b.id]: RIEN })); // affiché en même temps que les valeurs relues
        router.refresh();
      });
    });
  }

  /** Case à saisir d'une ligne de détail ; null = valeur calculée. */
  const rendreCase = (b: Budget, ligne: Ligne, culture: { id: string; nom: string } | null) => {
    const poste = posteDeLigne(ligne.cle);
    if (!poste || (poste === POSTE_TSA) !== (culture === null)) return null;
    const cle = culture ? cleCase(culture.id, poste) : CASE_TSA;
    const erreur = err.cases?.[cle];
    const gris = base.grises[cle] ?? 0;
    const texte = brouillon.cases[cle] ?? enTexte(b.valeurs[cle]);
    // Valeur reprise du budget précédent, pas retouchée : en gris elle aussi.
    const reprise = brouillon.cases[cle] === undefined && b.valeurs[cle] !== undefined && b.valeurs[cle] === budgets[rang - 1]?.valeurs[cle];
    const decimales = poste === POSTE_RENDEMENT || poste === POSTE_PRIX ? 2 : 0;
    return (
      <>
        <input
          className={`case-budget${reprise ? " reprise" : ""}${erreur ? " en-erreur" : ""}`}
          inputMode="decimal"
          autoComplete="off"
          maxLength={40}
          aria-label={`${ligne.libelle} – ${culture?.nom ?? "Total"}`}
          aria-invalid={!!erreur}
          placeholder={nombreFr(gris, gris ? decimales : 0)}
          value={texte}
          disabled={enCours}
          onChange={(e) => changerCase(b, cle, e.target.value)}
        />
        {erreur && <span className="message-case">{erreur}</span>}
      </>
    );
  };
  const blocsEnErreur = compte.blocs
    .filter((bl) => bl.lignes.some((l) => Object.keys(err.cases ?? {}).some((cle) => cle.endsWith(`|${posteDeLigne(l.cle)}`))))
    .map((bl) => bl.titre);

  return (
    <>
      {aSupprimer && (
        <ConfirmerSuppression
          question={`Supprimer « ${aSupprimer.nom} » ?`}
          supprimer={() => supprimerBudgetAction(aSupprimer.id)}
          fermer={() => setASupprimer(null)}
          apres={() => {
            setASupprimer(null);
            oublier();
            router.refresh();
          }}
        />
      )}
      {aRafraichir && (
        <ConfirmerSuppression
          question={`Actualiser « ${aRafraichir.nom} » avec les prix et les charges d'aujourd'hui ?`}
          libelles={{ oui: "Oui, actualiser", non: "Non, garder", enCours: "Actualisation…" }}
          supprimer={() => actualiserBudgetAction(aRafraichir.id)}
          fermer={() => setARafraichir(null)}
          apres={() => {
            setARafraichir(null);
            oublier();
            router.refresh();
          }}
        />
      )}
      {bandeau && <div role="alert" className="bandeau-erreur">{bandeau}</div>}
      <div>
        <div className={`onglets-budget${budget ? "" : " sans-budget"}`}>
          <div role="tablist" aria-label="Budgets prévisionnels" className="liste-budgets">
            {budgets.map((b) => (
              <button key={b.id} type="button" role="tab" aria-selected={b.id === budget?.id} className={`onglet-budget${b.id === budget?.id ? " on" : ""}`} onClick={() => choisir(b.id)}>
                {brouillons[b.id]?.nom ?? b.nom}
                {modifie(b.id) && <span className="point-modifie" title="Modifications non enregistrées"> ●</span>}
              </button>
            ))}
          </div>
          <button type="button" className="onglet-budget nouveau" disabled={enCours} onClick={nouveau}>+ Nouveau budget</button>
        </div>
        {budget && (
          <div className="barre-budget">
            <label htmlFor="nom-budget">Nom du budget</label>
            <span className="nom-budget">
              <input
                id="nom-budget"
                className={`saisie${err.nom ? " en-erreur" : ""}`}
                maxLength={200}
                autoComplete="off"
                disabled={enCours}
                value={brouillon.nom ?? budget.nom}
                onChange={(e) => {
                  const nom = e.target.value;
                  setErreurs((x) => ({ ...x, [budget.id]: { ...x[budget.id], nom: undefined } }));
                  changer(budget, (avant) => ({ ...avant, nom: nom === budget.nom ? undefined : nom }));
                }}
              />
              {err.nom && <span className="message-case">{err.nom}</span>}
            </span>
            <span className="actions-budget">
              {modifie(budget.id) && !enCours && <span className="non-enregistre">Modifications non enregistrées</span>}
              {enregistre === budget.id && <span role="status" className="budget-enregistre">✓ Budget enregistré</span>}
              <button type="button" className="enregistrer" disabled={enCours} aria-busy={enCours} onClick={() => enregistrer(budget)}>
                {enCours ? "Enregistrement…" : "Enregistrer le budget"}
              </button>
              {fige && aActualiser(fige, baseDuJour) && (
                <button type="button" className="actualiser-budget" disabled={enCours} onClick={() => setARafraichir(budget)}>Actualiser les prix et les charges</button>
              )}
              {budgets.length > 1 && (
                <button type="button" className="supprimer-budget" disabled={enCours} onClick={() => setASupprimer(budget)}>Supprimer ce budget</button>
              )}
            </span>
            {precedente && (
              <p className="formule-budget">
                Montants en gris = montant {precedente} ÷ surface {precedente} × surface {nomCampagne}
                <br />
                Rendement et prix en gris = ceux de {precedente}
                {rang > 0 && (
                  <>
                    <br />
                    Valeurs tapées dans « {budgets[rang - 1].nom} » : reprises telles quelles
                  </>
                )}
              </p>
            )}
          </div>
        )}
      </div>
      {budget && <TableauSynthese compte={compte} saisie={(ligne, culture) => rendreCase(budget, ligne, culture)} ouvrir={blocsEnErreur} />}
    </>
  );
}
