"use client";
/**
 * Formulaire Nouvel / Modifier achat (maquettes NouvelAchat / ModifierAchat.dc.html) : une facture, une ligne par
 * onglet. Total des lignes, montant total et usage par culture calculés à l'écran ; contrôles faits par le serveur
 * (src/lib/formulaires/achat.ts) avec les mêmes règles.
 */
import Link from "next/link";
import { useState, useTransition } from "react";
import { memeCulture, reprendreParts, useChangementDeCampagne } from "@/components/changement-campagne";
import { appeler, useEssais } from "@/components/envoi";
import { Neuf } from "@/components/Neuf";
import { QuestionCampagne, useQuestionCampagne } from "@/components/QuestionCampagne";
import {
  aUnCatalogue,
  culturesCocheesParDefaut,
  FAMILLES_FORMULAIRE,
  montantTotalLigne,
  TYPES_FORMULAIRE,
  uniteProposee,
  type CultureAchat,
  type TypeFormulaire,
} from "@/lib/calculs/achats";
import { nombreFr } from "@/lib/calculs/format";
import { lireNombreFr } from "@/lib/calculs/livraisons";
import { normaliser } from "@/lib/calculs/recherche";
import {
  DESTINATIONS,
  famillesDeLigne,
  produitDuNom,
  repartitionDeLigne,
  totalDesLignes,
  uniteNouveauProduit,
  type CleLigne,
  type ErreursAchat,
  type ProduitCatalogue,
  type SaisieAchatBrute,
  type SaisieLigneBrute,
} from "@/lib/formulaires/achat";
import type { EmpreinteFacture } from "@/lib/formulaires/empreinte-achat";
import type { CampagneDuFormulaire } from "@/lib/donnees/campagnes";
import { enregistrerAchatAction, type ResultatAchat } from "../actions";
import { ligneVide } from "./lignes";

export type LigneInitiale = SaisieLigneBrute & { type: TypeFormulaire | ""; famille: string };
export type EnteteInitiale = { date: string; fournisseur: string; numeroFacture: string; totalFacture: string };

type Props = {
  /** Clé de la facture (Modifier). */
  cle?: string;
  campagne: { slug: string; nom: string };
  campagnes: CampagneDuFormulaire[];
  /** Modifier : la facture en base à l'ouverture. */
  depart?: EmpreinteFacture;
  cultures: CultureAchat[];
  produits: ProduitCatalogue[];
  entete: EnteteInitiale;
  lignes: LigneInitiale[];
  retour: string;
};

type Ligne = LigneInitiale & { n: number };

const COULEUR_TYPE: Record<string, string> = { Intrants: "#15803D", Travaux: "#2563EB", "Frais généraux": "#CA8A04" };
const eur = (x: number) => `${nombreFr(x, 2)} €`;
const COCHE = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>;
const FLECHE = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;

export function FormulaireAchat(props: Props) {
  const signature = JSON.stringify([props.entete, props.lignes, props.depart]);
  return <Neuf signature={signature} formulaire={Formulaire} props={props} />;
}

function Formulaire({
  cle, campagne, campagnes, depart: empreinte, cultures, produits, entete: enteteInitiale, lignes: lignesInitiales, retour, enregistre,
}: Props & { enregistre: () => void }) {
  const modifier = cle !== undefined;
  const nouvelleLigne = (n: number): Ligne => ({ ...ligneVide(cultures), n });
  const depart = () => lignesInitiales.map((l, i) => ({ ...l, n: i + 1 }));

  const [entete, setEntete] = useState<EnteteInitiale>(enteteInitiale);
  const [lignes, setLignes] = useState<Ligne[]>(depart);
  const [active, setActive] = useState(1);
  const [prochain, setProchain] = useState(lignesInitiales.length + 1);
  // Gardée telle qu'à l'ouverture : la page peut se rafraîchir sous la saisie.
  const [empreinteOuverte] = useState(empreinte);
  const [erreurs, setErreurs] = useState<ErreursAchat>({});
  const [bandeau, setBandeau] = useState<string | null>(null);
  const [recap, setRecap] = useState<{ k: string; v: string }[] | null>(null);
  const [enCours, demarrer] = useTransition();
  const essais = useEssais<SaisieAchatBrute>();
  const qc = useQuestionCampagne({ campagne, campagnes, dateEnregistree: modifier ? enteteInitiale.date : undefined });
  useChangementDeCampagne(campagne.slug, cultures, (avant) => {
    const trouver = memeCulture(avant, cultures);
    setLignes((ls) =>
      ls.map((l) => {
        const type = l.type || "Intrants";
        const defaut = culturesCocheesParDefaut(type, avant);
        const parDefaut = defaut.length === (l.cochees?.length ?? 0) && defaut.every((c) => l.cochees?.includes(c));
        const cochees = parDefaut ? culturesCocheesParDefaut(type, cultures) : (l.cochees ?? []).flatMap((c) => trouver(c) ?? []);
        return { ...l, cochees, saisies: reprendreParts(l.saisies ?? {}, trouver) };
      }),
    );
    setErreurs({});
    setBandeau(null);
  });
  // Menu « Produit » ouvert, recherche, « + Nouveau produit », confirmation de suppression d'une ligne.
  const [choix, setChoix] = useState<{ n: number; recherche: string; nouveau: string | null } | null>(null);
  const [aSupprimer, setASupprimer] = useState<number | null>(null);

  const ligneActive = lignes.find((l) => l.n === active) ?? lignes[0];
  const index = lignes.indexOf(ligneActive);
  const erreursLigne = (i: number): Partial<Record<CleLigne, string>> => erreurs.lignes?.[i] ?? {};
  const el = erreursLigne(index);
  const ee = erreurs.entete ?? {};

  const maj = (n: number, o: Partial<Ligne>) => setLignes((ls) => ls.map((l) => (l.n === n ? { ...l, ...o } : l)));
  const majEntete = (k: keyof EnteteInitiale, v: string) => setEntete((x) => ({ ...x, [k]: v }));

  const produit = (l: Ligne) => produits.find((p) => p.id === l.produitId);
  const nomLigne = (l: Ligne) => produit(l)?.nom ?? l.nouveauProduit ?? (l.libelle || l.type || "Ligne");
  const montantDe = (l: Ligne) =>
    l.type ? montantTotalLigne(lireNombreFr(l.montant ?? ""), lireNombreFr(l.taxes ?? ""), l.type) : null;
  const unite = (l: Ligne) =>
    produit(l)?.unite ?? (l.nouveauProduit ? uniteNouveauProduit(l.famille) : uniteProposee(l.famille)) ?? "";

  const total = totalDesLignes(lignes);
  const totalImprime = lireNombreFr(entete.totalFacture);
  const ecart = totalImprime ? Math.round((total - totalImprime) * 100) / 100 : null;
  const controle = !totalImprime
    ? { texte: "Total de la facture à indiquer", classe: "" }
    : ecart
      ? { texte: `✗ Écart avec la facture : ${eur(ecart)}`, classe: " ko" }
      : { texte: "✓ Égal au total de la facture", classe: " ok" };

  function ajouterLigne() {
    setLignes((ls) => [...ls, nouvelleLigne(prochain)]);
    setActive(prochain);
    setProchain((p) => p + 1);
    setChoix(null);
  }
  function supprimerLigne(n: number) {
    const i = lignes.findIndex((l) => l.n === n);
    const reste = lignes.filter((l) => l.n !== n);
    setLignes(reste);
    // Les erreurs suivent leurs lignes.
    setErreurs((e) => ({ ...e, lignes: e.lignes?.filter((_, k) => k !== i) }));
    setActive(reste[Math.max(0, i - 1)].n);
    setASupprimer(null);
  }

  function saisie(): SaisieAchatBrute {
    return {
      ...entete,
      lignes: lignes.map((l) => ({
        achatId: l.achatId,
        type: l.type || undefined,
        famille: l.famille,
        produitId: l.produitId,
        nouveauProduit: l.nouveauProduit,
        libelle: l.libelle,
        quantite: l.quantite,
        montant: l.montant,
        taxes: l.type === "Intrants" ? l.taxes : undefined,
        destination: l.type === "Intrants" ? l.destination : undefined,
        cochees: l.cochees,
        mode: l.mode,
        saisies: Object.fromEntries(Object.entries(l.saisies ?? {}).filter(([, v]) => v.trim() !== "")),
      })),
    };
  }

  function enregistrer(confirme = false) {
    if (enCours) return;
    const controler = !confirme && qc.aPoser(entete.date);
    demarrer(async () => {
      const debut = Date.now();
      const envoyee = saisie();
      const r = await appeler<ResultatAchat>(
        () =>
          enregistrerAchatAction({
            cle,
            campagne: campagne.slug,
            controler,
            fournisseurInitial: modifier ? enteteInitiale.fournisseur : undefined,
            saisie: envoyee,
            depart: empreinteOuverte,
            essais: essais.joindre(),
          }),
        (message) => ({ ok: false, erreurs: {}, bandeau: message, incertain: true }),
      );
      essais.noter(envoyee, debut, r);
      if (r.ok) {
        enregistre();
        setRecap(r.recap);
        setErreurs({});
        setBandeau(null);
      } else {
        setErreurs(r.erreurs);
        setBandeau(r.bandeau);
        if (r.aConfirmer) return qc.demander(entete.date);
        // Ouvre la première ligne en erreur si la ligne affichée n'en a pas.
        const enErreur = (r.erreurs.lignes ?? []).findIndex((e) => Object.keys(e).length > 0);
        if (enErreur >= 0 && !Object.keys(r.erreurs.lignes?.[index] ?? {}).length) setActive(lignes[enErreur].n);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  function recommencer() {
    setRecap(null);
    setEntete({ date: enteteInitiale.date, fournisseur: "", numeroFacture: "", totalFacture: "" });
    setLignes([nouvelleLigne(prochain)]);
    setActive(prochain);
    setProchain((p) => p + 1);
  }

  const champEntete = (k: keyof EnteteInitiale, libelle: string, o: { type?: string; facultatif?: boolean; unite?: string; nombre?: boolean } = {}) => (
    <div className="groupe">
      <label htmlFor={`a-${k}`} className="etiquette">
        {libelle} {o.facultatif && <span className="facultatif petit">(facultatif)</span>}
      </label>
      <div className="saisie-unite">
        <input
          id={`a-${k}`}
          className={`saisie${ee[k as keyof typeof ee] ? " en-erreur" : ""}`}
          type={o.type ?? "text"}
          inputMode={o.nombre ? "decimal" : undefined}
          value={entete[k]}
          onChange={(e) => majEntete(k, e.target.value)}
          aria-invalid={!!ee[k as keyof typeof ee]}
          aria-describedby={ee[k as keyof typeof ee] ? `ea-${k}` : undefined}
        />
        {o.unite && <span className="unite">{o.unite}</span>}
      </div>
      {ee[k as keyof typeof ee] && <span id={`ea-${k}`} role="alert" className="message-erreur">{ee[k as keyof typeof ee]}</span>}
    </div>
  );

  const champLigne = (l: Ligne, k: "quantite" | "montant" | "taxes", libelle: string, unite: string, facultatif = false) => (
    <div className="groupe">
      <label htmlFor={`l${l.n}-${k}`} className="etiquette">
        {libelle} {facultatif && <span className="facultatif petit">(facultatif)</span>}
      </label>
      <div className="saisie-unite">
        <input
          id={`l${l.n}-${k}`}
          className={`saisie${el[k] ? " en-erreur" : ""}`}
          type="text"
          inputMode="decimal"
          value={l[k] ?? ""}
          onChange={(e) => maj(l.n, { [k]: e.target.value })}
          aria-invalid={!!el[k]}
          aria-describedby={el[k] ? `el${l.n}-${k}` : undefined}
        />
        <span className="unite">{unite || "—"}</span>
      </div>
      {el[k] && <span id={`el${l.n}-${k}`} role="alert" className="message-erreur">{el[k]}</span>}
    </div>
  );

  // ---------- Ligne affichée ----------
  const l = ligneActive;
  const type = l.type || null;
  const catalogue = type ? aUnCatalogue(type, l.famille) : false;
  const montant = montantDe(l);
  const rep = repartitionDeLigne({ ...l, saisies: l.saisies }, cultures);
  const menuOuvert = choix?.n === l.n;
  const produitsFamille = produits.filter((p) => p.famille === l.famille);
  const trouves = menuOuvert ? produitsFamille.filter((p) => normaliser(p.nom).includes(normaliser(choix.recherche.trim()))) : [];
  const texteProduit = produit(l)?.nom ?? l.nouveauProduit ?? (l.achatId && l.libelle ? l.libelle : null);

  function choisirType(t: TypeFormulaire) {
    if (t === l.type) return;
    maj(l.n, {
      type: t,
      famille: FAMILLES_FORMULAIRE[t][0],
      produitId: undefined,
      nouveauProduit: undefined,
      libelle: catalogue ? undefined : l.libelle,
      cochees: culturesCocheesParDefaut(t, cultures),
      saisies: {},
    });
    setChoix(null);
  }
  function creerProduit(nom: string) {
    const n = nom.trim();
    if (!n) return;
    const existant = produitDuNom(produits, l.famille, n);
    maj(l.n, existant ? { produitId: existant.id, nouveauProduit: undefined } : { produitId: undefined, nouveauProduit: n });
    setChoix(null);
  }

  return (
    <main className="contenu formulaire formulaire-achat">
      {qc.question && (
        <QuestionCampagne
          question={qc.question}
          chemin={modifier ? undefined : "/achats/nouvel"}
          fermer={qc.fermer}
          garder={() => {
            qc.confirmer();
            enregistrer(true);
          }}
        />
      )}
      {choix && <button type="button" tabIndex={-1} aria-label="Fermer le menu" className="voile-menu" onClick={() => setChoix(null)} />}
      <div className="entete-formulaire">
        <div>
          <h1>{modifier ? "Modifier l'achat" : "Nouvel achat"}</h1>
          <p className="campagne-formulaire">Campagne {campagne.nom}</p>
        </div>
        <Link href={retour} className="annuler">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          Retour aux achats
        </Link>
      </div>

      {recap ? (
        <div className="fait">
          <div className="rond-fait">
            <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
          </div>
          <h2 role="status">{modifier ? "Achat modifié" : "Achat enregistré"}</h2>
          <dl className="recap">
            {recap.map((r) => (
              <div key={r.k}>
                <dt>{r.k}</dt>
                <dd>{r.v}</dd>
              </div>
            ))}
          </dl>
          <div className="boutons-fait">
            {!modifier && (
              <button type="button" className="enregistrer" onClick={recommencer}>
                + Saisir un autre achat
              </button>
            )}
            <Link href={retour} className="enregistrer secondaire">Voir les achats</Link>
          </div>
        </div>
      ) : (
        <>
          {bandeau && (
            <div role="alert" className="bandeau-erreur">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5v.5" /></svg>
              {bandeau}
            </div>
          )}

          <section aria-label="La facture" className="cadre-facture">
            {champEntete("date", "Date", { type: "date" })}
            {champEntete("fournisseur", "Fournisseur / libellé")}
            {champEntete("numeroFacture", "N° facture", { facultatif: true })}
            {champEntete("totalFacture", "Total de la facture", { unite: "€", nombre: true })}
          </section>

          <div role="tablist" aria-label="Lignes de la facture" className="onglets-lignes">
            {lignes.map((x, i) => {
              const on = x.n === l.n;
              const m = montantDe(x);
              const enErreur = Object.keys(erreursLigne(i)).length > 0;
              return (
                <button
                  key={x.n}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  className={`onglet-ligne${on ? " on" : ""}`}
                  onClick={() => {
                    setActive(x.n);
                    setChoix(null);
                    setASupprimer(null);
                  }}
                >
                  <span className="titre-onglet">
                    Ligne {i + 1}
                    {enErreur && <span className="point-rouge" aria-label="en erreur"> ●</span>}
                  </span>
                  <span className="sous-onglet">{nomLigne(x)}{m !== null ? ` · ${eur(m)}` : ""}</span>
                </button>
              );
            })}
            <button type="button" className="onglet-ajouter" onClick={ajouterLigne}>+ Ajouter une ligne</button>
          </div>

          <section aria-label={`Ligne ${index + 1}`} className="cadre-ligne" style={{ borderTopColor: type ? COULEUR_TYPE[type] : "#C9CEC6" }}>
            <div className="tete-ligne">
              <h2>Ligne {index + 1}</h2>
              <div role="radiogroup" aria-label="Type de ligne" className="segments">
                {TYPES_FORMULAIRE.map((t) => (
                  <button key={t} type="button" role="radio" aria-checked={t === l.type} className={`seg${t === l.type ? " on" : ""}`} onClick={() => choisirType(t)}>
                    {t}
                  </button>
                ))}
              </div>
              {el.type && <span role="alert" className="message-erreur">{el.type}</span>}
              {lignes.length > 1 && aSupprimer !== l.n && (
                <button type="button" className="bouton-supprimer-ligne" onClick={() => setASupprimer(l.n)}>Supprimer cette ligne</button>
              )}
              {aSupprimer === l.n && (
                <span role="alertdialog" aria-label="Confirmer la suppression" className="confirmer-dedans pleine">
                  <span>Supprimer cette ligne de la facture ?</span>
                  <button type="button" className="bouton-supprimer petit" onClick={() => supprimerLigne(l.n)}>Oui, supprimer</button>
                  <button type="button" className="bouton-fermer petit" autoFocus onClick={() => setASupprimer(null)}>Non, garder</button>
                </span>
              )}
            </div>

            {type && (
              <>
                <div className="famille-produit">
                  <div className="groupe">
                    <label htmlFor={`l${l.n}-famille`} className="etiquette">Famille</label>
                    <select
                      id={`l${l.n}-famille`}
                      className={`saisie${el.famille ? " en-erreur" : ""}`}
                      value={l.famille}
                      onChange={(e) => {
                        // Le produit appartient à une famille : il est redemandé (S-23).
                        maj(l.n, { famille: e.target.value, produitId: undefined, nouveauProduit: undefined, libelle: catalogue ? undefined : l.libelle });
                        setChoix(null);
                      }}
                      aria-invalid={!!el.famille}
                    >
                      {famillesDeLigne(type, l.famille).map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                    {el.famille && <span role="alert" className="message-erreur">{el.famille}</span>}
                  </div>

                  {catalogue ? (
                    <div className="groupe choix-produit">
                      <span className="etiquette" id={`l${l.n}-lab-produit`}>Produit</span>
                      <button
                        type="button"
                        className={`saisie bouton-produit${el.produit ? " en-erreur" : ""}${texteProduit ? "" : " gris"}`}
                        aria-labelledby={`l${l.n}-lab-produit`}
                        aria-haspopup="listbox"
                        aria-expanded={menuOuvert}
                        aria-describedby={el.produit ? `el${l.n}-produit` : undefined}
                        onClick={() => setChoix(menuOuvert ? null : { n: l.n, recherche: "", nouveau: null })}
                      >
                        <span>{texteProduit ?? "Choisir un produit"}</span>
                        {FLECHE}
                      </button>
                      {el.produit && <span id={`el${l.n}-produit`} role="alert" className="message-erreur">{el.produit}</span>}
                      {menuOuvert && (
                        <div className="menu-produits">
                          <label htmlFor={`l${l.n}-recherche`} className="sr-only">Rechercher un produit</label>
                          <input
                            id={`l${l.n}-recherche`}
                            className="saisie fin"
                            type="search"
                            placeholder="Rechercher…"
                            autoFocus
                            value={choix.recherche}
                            onChange={(e) => setChoix({ ...choix, recherche: e.target.value })}
                          />
                          <div role="listbox" aria-label="Produits" className="liste-produits">
                            {trouves.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                role="option"
                                aria-selected={p.id === l.produitId}
                                className={`option-produit${p.id === l.produitId ? " on" : ""}`}
                                onClick={() => {
                                  maj(l.n, { produitId: p.id, nouveauProduit: undefined });
                                  setChoix(null);
                                }}
                              >
                                {p.nom}
                              </button>
                            ))}
                            {!trouves.length && <p className="aucun-produit">Aucun produit trouvé.</p>}
                          </div>
                          {choix.nouveau === null ? (
                            <button type="button" className="bouton-nouveau-produit" onClick={() => setChoix({ ...choix, nouveau: choix.recherche })}>
                              + Nouveau produit
                            </button>
                          ) : (
                            <div className="nouveau-produit">
                              <div className="groupe">
                                <label htmlFor={`l${l.n}-nouveau`} className="etiquette">Nom du nouveau produit</label>
                                <input
                                  id={`l${l.n}-nouveau`}
                                  className="saisie"
                                  type="text"
                                  autoFocus
                                  value={choix.nouveau}
                                  onChange={(e) => setChoix({ ...choix, nouveau: e.target.value })}
                                  onKeyDown={(e) => e.key === "Enter" && creerProduit(choix.nouveau ?? "")}
                                />
                              </div>
                              <span className="info-nouveau">
                                Famille : <b>{l.famille}</b> · unité : <b>{uniteNouveauProduit(l.famille)}</b>
                              </span>
                              <button type="button" className="bouton-creer-produit" onClick={() => creerProduit(choix.nouveau ?? "")}>
                                Créer le produit
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="groupe">
                      <label htmlFor={`l${l.n}-libelle`} className="etiquette">Libellé</label>
                      <input
                        id={`l${l.n}-libelle`}
                        className={`saisie${el.libelle ? " en-erreur" : ""}`}
                        type="text"
                        value={l.libelle ?? ""}
                        onChange={(e) => maj(l.n, { libelle: e.target.value })}
                        aria-invalid={!!el.libelle}
                      />
                      {el.libelle && <span role="alert" className="message-erreur">{el.libelle}</span>}
                    </div>
                  )}
                </div>

                <div className="deux-colonnes">
                  {champLigne(l, "quantite", "Quantité", unite(l), true)}
                  {champLigne(l, "montant", type === "Intrants" ? "Montant produit" : "Montant", "€")}
                </div>

                {type === "Intrants" && (
                  <div className="deux-colonnes">
                    {champLigne(l, "taxes", "Taxes", "€", true)}
                    <div className="bloc-net">
                      <span className="colonne">
                        <span className="ligne-net">
                          <span className="etiquette">Montant total</span>
                          <b>{montant === null ? "—" : eur(montant)}</b>
                        </span>
                        <span className="formule">= montant produit + taxes</span>
                      </span>
                    </div>
                  </div>
                )}

                {type === "Intrants" && (
                  <div className="ligne-destination">
                    <span className="etiquette" id={`l${l.n}-lab-dest`}>Destination</span>
                    <div role="radiogroup" aria-labelledby={`l${l.n}-lab-dest`} className="segments">
                      {DESTINATIONS.map((d) => (
                        <button key={d} type="button" role="radio" aria-checked={l.destination === d} className={`seg${l.destination === d ? " on" : ""}`} onClick={() => maj(l.n, { destination: d })}>
                          {d}
                        </button>
                      ))}
                    </div>
                    {el.destination && <span role="alert" className="message-erreur">{el.destination}</span>}
                  </div>
                )}

                {rep && (
                  <div className={`bloc-usage${el.repartition ? " en-erreur" : ""}`}>
                    <div className="tete-usage">
                      <span className="colonne">
                        <span className="etiquette">Usage par culture</span>
                        <span className="formule">
                          {type === "Frais généraux" ? "% proposés au prorata des surfaces, jachère comprise" : "% proposés au prorata des surfaces, hors jachère"}
                        </span>
                      </span>
                      <div role="group" aria-label="Répartir en" className="segments">
                        {(["pct", "eur"] as const).map((m) => (
                          <button key={m} type="button" className={`seg${l.mode === m ? " on" : ""}`} aria-pressed={l.mode === m} onClick={() => maj(l.n, { mode: m, saisies: {} })}>
                            {m === "pct" ? "en %" : "en €"}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="lignes-usage">
                      {cultures.map((c, i) => {
                        const p = rep.parts[i];
                        const on = p.cochee;
                        return (
                          <div key={c.syntheseId} className="ligne-usage" style={{ borderColor: on ? c.couleur : "#C9CEC6" }}>
                            <button
                              type="button"
                              aria-pressed={on}
                              className="coche-culture"
                              onClick={() =>
                                maj(l.n, {
                                  cochees: on ? (l.cochees ?? []).filter((x) => x !== c.syntheseId) : [...(l.cochees ?? []), c.syntheseId],
                                  saisies: {},
                                })
                              }
                            >
                              <span className={`case${on ? " on" : ""}`}>{on && COCHE}</span>
                              <span className="pastille-culture" style={{ background: c.couleur }} />
                              {c.nom}
                            </button>
                            {on && (
                              <>
                                <span className="saisie-unite">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    aria-label={`Part ${c.nom}`}
                                    className="saisie part-usage"
                                    value={l.saisies?.[c.syntheseId] ?? ""}
                                    placeholder={p.proposee === null ? "" : nombreFr(p.proposee, l.mode === "pct" ? 1 : 2)}
                                    onChange={(e) => maj(l.n, { saisies: { ...l.saisies, [c.syntheseId]: e.target.value } })}
                                  />
                                  <span className="unite">{l.mode === "pct" ? "%" : "€"}</span>
                                </span>
                                <b className="montant-usage">{eur(p.montantEur)}</b>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <span role={el.repartition ? "alert" : undefined} className={`message-reste${rep.erreur ? " ko" : " ok"}`}>
                      {el.repartition && rep.erreur === null ? el.repartition : rep.message}
                    </span>
                  </div>
                )}
              </>
            )}
          </section>

          <div className="barre-total">
            <span className="colonne">
              <span className="texte-total">
                Total des lignes : <b>{eur(total)}</b>
              </span>
              <span className="formule">= somme des montants des lignes</span>
            </span>
            <span className={`controle-total${controle.classe}`}>{controle.texte}</span>
          </div>

          <div className="pied-formulaire">
            <Link href={retour} className="annuler">Annuler</Link>
            <button type="button" className="enregistrer" onClick={() => enregistrer()} disabled={enCours} aria-busy={enCours}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 10 17 19 7" /></svg>
              {enCours ? "Enregistrement…" : modifier ? "Enregistrer les modifications" : "Enregistrer l'achat"}
            </button>
          </div>
        </>
      )}
    </main>
  );
}
