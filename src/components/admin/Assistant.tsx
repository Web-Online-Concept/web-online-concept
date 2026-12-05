"use client";

import type { ModelMessage } from "ai";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { confirmerProposition, envoyerAssistant } from "@/app/(interne)/admin/(espace)/assistant/actions";
import { Etincelle, Icone, type NomIcone } from "@/components/admin/Icones";
import { Copier } from "@/components/admin/OutilsArticle";
import type { Bloc, Proposition } from "@/lib/admin/assistant";

// Chat de l'assistant : demande écrite ou dictée, réponses, fiches de confirmation des créations.
// La conversation est gardée dans l'onglet (sessionStorage) pour survivre à un rechargement.

type Bulle = { role: "moi" | "assistant" | "erreur"; texte: string; propositions?: string[]; blocs?: Bloc[] };
type EtatFiche = { statut: "attente" | "envoi" | "fait" | "ignoree" | "erreur"; lien?: string; libelle?: string; message?: string; id?: string };
type Session = {
  bulles: Bulle[];
  historique: ModelMessage[];
  propositions: Proposition[];
  fiches: Record<string, EtatFiche>;
  evenements: string[];
};

const CLE = "woc-assistant";
const VIERGE: Session = { bulles: [], historique: [], propositions: [], fiches: {}, evenements: [] };

const SUGGESTIONS = [
  "Qu'est-ce que j'ai à faire aujourd'hui ?",
  "Quelles factures sont en attente de paiement ?",
  "Combien dois-je déclarer à l'URSSAF ce mois-ci ?",
  "Propose-moi des idées d'articles",
  "Rédige une relance pour les factures en retard",
  "Quel est mon bilan de l'année ?",
];

const CHAMPS_CLIENT: Record<string, string> = {
  type: "Type",
  nom: "Nom",
  siren: "SIREN",
  siret: "SIRET",
  tva_intra: "TVA intracommunautaire",
  adresse: "Adresse",
  code_postal: "Code postal",
  ville: "Ville",
  pays: "Pays",
  contact_nom: "Contact",
  email: "E-mail",
  telephone: "Téléphone",
  notes: "Notes",
};

const euros = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n);
const dateFr = (iso?: string) => (iso ? new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z")) : "");

// Mise en forme légère des réponses : paragraphes, listes, gras et chemins de l'admin cliquables
function enLigne(texte: string): ReactNode[] {
  return texte.split(/(\*\*[^*]+\*\*|\/admin(?:\/[\w#-]+)*)/g).map((m, i) => {
    if (m.startsWith("**") && m.endsWith("**")) return <strong key={i}>{m.slice(2, -2)}</strong>;
    if (m.startsWith("/admin"))
      return (
        <Link key={i} href={m} className="font-medium text-bleu hover:text-[#1638A8]">
          {m === "/admin" ? "tableau de bord" : "ouvrir"}
        </Link>
      );
    return <Fragment key={i}>{m}</Fragment>;
  });
}

function Texte({ texte }: { texte: string }) {
  const blocs = texte.split(/\n{2,}/);
  return (
    <div className="flex flex-col gap-2.5">
      {blocs.map((b, i) => {
        const lignes = b.split("\n");
        if (lignes.every((l) => /^\s*([-•*]|\d+\.)\s/.test(l)))
          return (
            <ul key={i} className="flex list-disc flex-col gap-1 pl-5">
              {lignes.map((l, j) => (
                <li key={j}>{enLigne(l.replace(/^\s*([-•*]|\d+\.)\s/, ""))}</li>
              ))}
            </ul>
          );
        return (
          <p key={i} className="whitespace-pre-wrap">
            {enLigne(b)}
          </p>
        );
      })}
    </div>
  );
}

type LigneDoc = { designation: string; description?: string; quantite: number; unite?: string; prix_unitaire: number };

function Lignes({ lignes }: { lignes: LigneDoc[] }) {
  const total = lignes.reduce((t, l) => t + l.quantite * l.prix_unitaire, 0);
  return (
    <>
      <ul className="flex flex-col divide-y divide-[#E3E9F0] rounded-xl border border-[#E3E9F0] bg-white">
        {lignes.map((l, i) => (
          <li key={i} className="flex items-start justify-between gap-3 px-3 py-2">
            <span className="min-w-0">
              <span className="block font-medium text-nuit">{l.designation}</span>
              {l.description && <span className="block text-[13px] text-[#4A6178]">{l.description}</span>}
              <span className="block text-[13px] text-[#6B8299]">
                {l.quantite} {l.unite ?? ""} × {euros(l.prix_unitaire)}
              </span>
            </span>
            <span className="shrink-0 font-medium tabular-nums">{euros(l.quantite * l.prix_unitaire)}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-center justify-between font-semibold text-nuit">
        <span>Total (TVA non applicable)</span>
        <span className="tabular-nums">{euros(total)}</span>
      </p>
    </>
  );
}

function Ligne({ libelle, children }: { libelle: string; children: ReactNode }) {
  return (
    <p>
      <span className="text-[#6B8299]">{libelle} </span>
      {children}
    </p>
  );
}

function Fiche({ p, etat, onConfirmer, onIgnorer }: { p: Proposition; etat: EtatFiche; onConfirmer: () => void; onIgnorer: () => void }) {
  let titre = "";
  let icone: NomIcone = "factures";
  let action = "Confirmer";
  let enCours = "Enregistrement…";
  let corps: ReactNode = null;

  if (p.genre === "client") {
    titre = "Nouveau client";
    icone = "clients";
    const d = p.donnees;
    corps = (
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-[#6B8299]">Nom</dt>
        <dd className="font-medium text-nuit">{d.nom}</dd>
        <dt className="text-[#6B8299]">Type</dt>
        <dd>{d.type === "particulier" ? "Particulier" : "Entreprise"}</dd>
        {[
          ["SIREN", d.siren],
          ["Contact", d.contact_nom],
          ["Adresse", [d.adresse, [d.code_postal, d.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ")],
          ["E-mail", d.email],
          ["Téléphone", d.telephone],
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <Fragment key={k}>
              <dt className="text-[#6B8299]">{k}</dt>
              <dd className="min-w-0 break-words">{v}</dd>
            </Fragment>
          ))}
      </dl>
    );
  } else if (p.genre === "devis" || p.genre === "facture") {
    titre = p.genre === "devis" ? "Devis en brouillon" : "Facture en brouillon";
    icone = p.genre === "devis" ? "devis" : "factures";
    const d = p.donnees;
    const date = p.genre === "devis" ? (p.donnees.date_validite ? `Valable jusqu'au ${dateFr(p.donnees.date_validite)}` : "") : p.donnees.date_echeance ? `Échéance le ${dateFr(p.donnees.date_echeance)}` : "";
    corps = (
      <div className="flex flex-col gap-2 text-sm">
        <Ligne libelle="Client">
          <span className="font-medium text-nuit">{p.client}</span>
        </Ligne>
        <Ligne libelle="Objet">{d.objet}</Ligne>
        <Lignes lignes={d.lignes} />
        {date && <p className="text-[#4A6178]">{date}</p>}
        {d.notes && <p className="text-[#4A6178]">Note : {d.notes}</p>}
      </div>
    );
  } else if (p.genre === "encaissement") {
    titre = "Paiement reçu";
    const d = p.donnees;
    corps = (
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-[#6B8299]">Facture</dt>
        <dd className="min-w-0 break-words font-medium text-nuit">{p.facture}</dd>
        <dt className="text-[#6B8299]">Montant</dt>
        <dd className="font-medium tabular-nums">{euros(d.montant)}</dd>
        <dt className="text-[#6B8299]">Reçu le</dt>
        <dd>{dateFr(d.date_encaissement)}</dd>
        <dt className="text-[#6B8299]">Mode</dt>
        <dd className="capitalize">{d.mode}</dd>
      </dl>
    );
  } else if (p.genre === "article") {
    titre = "Article à rédiger";
    icone = "blog";
    action = "Rédiger l'article";
    enCours = "Rédaction en cours, une à trois minutes…";
    corps = (
      <div className="flex flex-col gap-2 text-sm">
        <Ligne libelle="Sujet">
          <span className="font-medium text-nuit">{p.donnees.sujet}</span>
        </Ligne>
        {p.donnees.notes && <Ligne libelle="Consignes">{p.donnees.notes}</Ligne>}
        <p className="text-[#4A6178]">Texte, deux schémas et traductions anglaise et espagnole. L&apos;article reste en brouillon : vous ajoutez la couverture et publiez depuis sa page.</p>
      </div>
    );
  } else if (p.genre === "modif_client") {
    titre = "Modification du client";
    icone = "clients";
    corps = (
      <div className="flex flex-col gap-2 text-sm">
        <Ligne libelle="Client">
          <span className="font-medium text-nuit">{p.client}</span>
        </Ligne>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
          {Object.entries(p.donnees.changements).map(([k, v]) => (
            <Fragment key={k}>
              <dt className="text-[#6B8299]">{CHAMPS_CLIENT[k] ?? k}</dt>
              <dd className="min-w-0 break-words">
                {p.avant[k] && <span className="mr-2 text-[#8A9BB0] line-through">{p.avant[k]}</span>}
                <span className="font-medium text-nuit">{String(v ?? "").trim() || "(effacé)"}</span>
              </dd>
            </Fragment>
          ))}
        </dl>
      </div>
    );
  } else {
    const d = p.donnees;
    titre = "Modification du brouillon";
    icone = d.type === "devis" ? "devis" : "factures";
    corps = (
      <div className="flex flex-col gap-2 text-sm">
        <p className="font-medium text-nuit">{p.document}</p>
        {d.objet ? (
          <Ligne libelle="Objet">
            <span className="mr-2 text-[#8A9BB0] line-through">{p.avant.objet}</span>
            {d.objet}
          </Ligne>
        ) : (
          <Ligne libelle="Objet">{p.avant.objet}</Ligne>
        )}
        {d.lignes ? <Lignes lignes={d.lignes} /> : <p className="text-[#4A6178]">Lignes inchangées, total {euros(p.avant.total)}</p>}
        {d.date && <p className="text-[#4A6178]">{d.type === "devis" ? `Valable jusqu'au ${dateFr(d.date)}` : `Échéance le ${dateFr(d.date)}`}</p>}
        {d.notes !== undefined && <p className="text-[#4A6178]">{d.notes.trim() ? `Note : ${d.notes}` : "Note retirée"}</p>}
      </div>
    );
  }

  return (
    <div className={`mt-3 rounded-2xl border p-4 ${etat.statut === "fait" ? "border-[#BFEBD3] bg-[#F1FBF5]" : etat.statut === "ignoree" ? "border-[#E3E9F0] bg-white opacity-60" : "border-[#CFDCF2] bg-white"}`}>
      <p className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-nuit">
        <Icone nom={icone} className="h-[18px] w-[18px] text-bleu" />
        {titre}
        <span className="ml-auto text-xs font-medium text-[#6B8299]">{p.id}</span>
      </p>
      {corps}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {etat.statut === "fait" ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0E7A45]">
              <Icone nom="coche" className="h-4 w-4" />
              {etat.libelle}
            </span>
            {etat.lien && (
              <Link href={etat.lien} className="text-sm font-medium text-bleu hover:text-[#1638A8]">
                Ouvrir
              </Link>
            )}
          </>
        ) : etat.statut === "ignoree" ? (
          <span className="text-sm text-[#6B8299]">Ignorée</span>
        ) : (
          <>
            <button
              type="button"
              onClick={onConfirmer}
              disabled={etat.statut === "envoi"}
              className="inline-flex items-center gap-1.5 rounded-full bg-bleu px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1638A8] disabled:opacity-60"
            >
              <Icone nom="coche" className="h-4 w-4" />
              {etat.statut === "envoi" ? enCours : action}
            </button>
            {etat.statut !== "envoi" && (
              <button type="button" onClick={onIgnorer} className="text-sm font-medium text-[#4A6178] hover:text-nuit">
                Ignorer
              </button>
            )}
            {etat.statut === "erreur" && <p className="w-full text-sm text-[#B42318]">{etat.message}</p>}
          </>
        )}
      </div>
    </div>
  );
}

// Texte prêt à copier (e-mail, post X, prompt d'image), avec ouverture dans la messagerie quand il a un destinataire
function BlocTexte({ b }: { b: Extract<Bloc, { genre: "texte" }> }) {
  const mailto = b.destinataire
    ? `mailto:${b.destinataire}?${new URLSearchParams({ ...(b.objet ? { subject: b.objet } : {}), body: b.texte }).toString().replace(/\+/g, "%20")}`
    : null;
  return (
    <div className="mt-3 rounded-2xl border border-[#CFDCF2] bg-white p-4">
      <p className="mb-2 flex items-center gap-2 text-[15px] font-semibold text-nuit">
        <Icone nom={b.destinataire ? "enveloppe" : "copier"} className="h-[18px] w-[18px] shrink-0 text-bleu" />
        <span className="min-w-0">{b.titre}</span>
      </p>
      {(b.destinataire || b.objet) && (
        <div className="mb-2 flex flex-col gap-0.5 text-sm">
          {b.destinataire && <Ligne libelle="À">{b.destinataire}</Ligne>}
          {b.objet && <Ligne libelle="Objet">{b.objet}</Ligne>}
        </div>
      )}
      <div className="rounded-xl bg-ciel p-3.5">
        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-nuit">{b.texte}</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Copier texte={b.texte} />
        {mailto && (
          <a href={mailto} className="inline-flex items-center gap-1.5 text-sm font-medium text-bleu hover:text-[#1638A8]">
            <Icone nom="enveloppe" className="h-4 w-4" />
            Ouvrir dans ma messagerie
          </a>
        )}
        {b.limite && b.longueur !== undefined && (
          <span className={`text-sm ${b.longueur > b.limite ? "font-medium text-[#B42318]" : "text-[#4A6178]"}`}>
            {b.longueur} / {b.limite} caractères
          </span>
        )}
      </div>
    </div>
  );
}

// Idées d'articles : un clic lance la préparation de l'article choisi
function BlocIdees({ b, onChoisir }: { b: Extract<Bloc, { genre: "idees" }>; onChoisir: (titre: string, angle: string) => void }) {
  return (
    <div className="mt-3 rounded-2xl border border-[#CFDCF2] bg-white p-2">
      <p className="flex items-center gap-2 px-2 pb-1 pt-2 text-[15px] font-semibold text-nuit">
        <Icone nom="idee" className="h-[18px] w-[18px] text-bleu" />
        Idées d&apos;articles
      </p>
      <ul className="flex flex-col">
        {b.idees.map((x) => (
          <li key={x.titre} className="flex flex-col gap-1 rounded-xl px-2 py-3 sm:flex-row sm:items-start sm:gap-4">
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-nuit">{x.titre}</span>
              <span className="mt-0.5 block text-sm leading-relaxed text-[#4A6178]">{x.angle}</span>
            </span>
            <button
              type="button"
              onClick={() => onChoisir(x.titre, x.angle)}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-[#D5DEE8] bg-ciel px-3 py-1.5 text-sm font-medium text-nuit hover:border-bleu hover:text-bleu"
            >
              <Icone nom="crayon" className="h-4 w-4" />
              Rédiger cet article
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Dictée par la reconnaissance vocale du navigateur (Chrome, Edge, Safari) ; absente ailleurs
type Reconnaissance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function useDictee(setTexte: (f: (t: string) => string) => void) {
  const [disponible, setDisponible] = useState(false);
  const [ecoute, setEcoute] = useState(false);
  const [erreur, setErreur] = useState("");
  const reco = useRef<Reconnaissance | null>(null);
  const base = useRef("");

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Reconnaissance; webkitSpeechRecognition?: new () => Reconnaissance };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- détection d'une fonction du navigateur, côté client uniquement
    setDisponible(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  const basculer = useCallback(() => {
    if (ecoute) {
      reco.current?.stop();
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => Reconnaissance; webkitSpeechRecognition?: new () => Reconnaissance };
    const Classe = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Classe) return;
    const r = new Classe();
    r.lang = "fr-FR";
    r.continuous = true;
    r.interimResults = true;
    setTexte((t) => {
      base.current = t.trim() ? t.trim() + " " : "";
      return t;
    });
    r.onresult = (e) => {
      let dicte = "";
      for (let i = 0; i < e.results.length; i++) dicte += e.results[i][0].transcript;
      setTexte(() => base.current + dicte.trim());
    };
    r.onend = () => setEcoute(false);
    r.onerror = (e) => {
      setEcoute(false);
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setErreur("Autorisez l'accès au micro pour ce site dans votre navigateur.");
      else if (e.error !== "aborted" && e.error !== "no-speech") setErreur("La dictée s'est interrompue. Réessayez.");
    };
    reco.current = r;
    setErreur("");
    setEcoute(true);
    r.start();
  }, [ecoute, setTexte]);

  useEffect(() => () => reco.current?.stop(), []);
  return { disponible, ecoute, basculer, erreur };
}

export default function Assistant() {
  const [s, setS] = useState<Session>(VIERGE);
  const [texte, setTexte] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [long, setLong] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLTextAreaElement>(null);
  const dictee = useDictee(setTexte);

  // Reprise de la conversation de l'onglet
  useEffect(() => {
    try {
      const brut = sessionStorage.getItem(CLE);
      if (brut) {
        const lu = { ...VIERGE, ...JSON.parse(brut) } as Session;
        // Confirmation interrompue par un rechargement : résultat inconnu, à vérifier avant de recommencer
        for (const [id, f] of Object.entries(lu.fiches))
          if (f.statut === "envoi") lu.fiches[id] = { statut: "erreur", message: "Page rechargée pendant l'enregistrement : vérifiez dans l'admin avant de confirmer à nouveau." };
        // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture du stockage du navigateur après le premier rendu
        setS(lu);
      }
    } catch {
      /* stockage indisponible : conversation non conservée */
    }
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(CLE, JSON.stringify(s));
    } catch {
      /* quota ou mode privé */
    }
  }, [s]);
  useEffect(() => {
    if (s.bulles.length || enCours) fin.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [s.bulles.length, enCours]);
  // Réponse longue (idées d'articles, post X, bilan) : message d'attente adapté
  useEffect(() => {
    if (!enCours) return;
    const t = setTimeout(() => setLong(true), 9000);
    return () => {
      clearTimeout(t);
      setLong(false);
    };
  }, [enCours]);

  const envoyer = async (demande: string) => {
    const t = demande.trim();
    if (!t || enCours) return;
    if (dictee.ecoute) dictee.basculer();
    // Les confirmations faites depuis le dernier message sont signalées à l'assistant
    const aEnvoyer = s.evenements.length ? `[Information : ${s.evenements.join(" ; ")}]\n\n${t}` : t;
    setS((x) => ({ ...x, bulles: [...x.bulles, { role: "moi", texte: t }], evenements: [] }));
    setTexte("");
    setEnCours(true);
    const r = await envoyerAssistant(s.historique, aEnvoyer, s.propositions).catch(() => ({ statut: "erreur" as const, message: "Connexion perdue. Réessayez." }));
    setEnCours(false);
    if (r.statut === "erreur") {
      setS((x) => ({ ...x, bulles: [...x.bulles, { role: "erreur", texte: r.message }], evenements: s.evenements }));
      return;
    }
    setS((x) => ({
      ...x,
      historique: r.historique,
      propositions: [...x.propositions, ...r.propositions],
      fiches: { ...x.fiches, ...Object.fromEntries(r.propositions.map((p) => [p.id, { statut: "attente" } as EtatFiche])) },
      bulles: [
        ...x.bulles,
        {
          role: "assistant",
          texte: r.texte || (r.propositions.length ? "Vérifiez la fiche, puis confirmez." : r.blocs.length ? "Voici." : "…"),
          propositions: r.propositions.map((p) => p.id),
          blocs: r.blocs,
        },
      ],
    }));
  };

  const confirmer = async (p: Proposition) => {
    setS((x) => ({ ...x, fiches: { ...x.fiches, [p.id]: { statut: "envoi" } } }));
    const clientsCrees = Object.fromEntries(
      Object.entries(s.fiches)
        .filter(([, f]) => f.statut === "fait" && f.id)
        .map(([id, f]) => [id, f.id!]),
    );
    const r = await confirmerProposition(p, clientsCrees).catch(() => ({ statut: "erreur" as const, message: "Connexion perdue. Réessayez." }));
    if (r.statut === "erreur") {
      setS((x) => ({ ...x, fiches: { ...x.fiches, [p.id]: { statut: "erreur", message: r.message } } }));
      return;
    }
    setS((x) => ({
      ...x,
      fiches: { ...x.fiches, [p.id]: { statut: "fait", lien: r.lien, libelle: r.libelle, id: r.id } },
      evenements: [...x.evenements, `proposition ${p.id} confirmée par Florent (${r.libelle.toLowerCase()}, identifiant ${r.id}, ${r.lien})`],
    }));
  };

  const ignorer = (p: Proposition) =>
    setS((x) => ({ ...x, fiches: { ...x.fiches, [p.id]: { statut: "ignoree" } }, evenements: [...x.evenements, `proposition ${p.id} ignorée par Florent`] }));

  const recommencer = () => {
    if (dictee.ecoute) dictee.basculer();
    setS(VIERGE);
    setTexte("");
    champ.current?.focus();
  };

  return (
    <div className="flex flex-col">
      <div className="flex min-h-[50vh] flex-col gap-4 pb-6">
        {s.bulles.length === 0 && (
          <div className="rounded-3xl border border-[#E3E9F0] bg-white p-6 shadow-sm">
            <p className="flex items-center gap-2 text-lg font-semibold text-nuit">
              <Etincelle className="h-5 w-5 text-bleu" />
              Que puis-je faire pour vous ?
            </p>
            <p className="mt-1.5 text-[15px] leading-relaxed text-[#4A6178]">
              Demandez un devis, une facture, un client, un paiement reçu ou un article de blog : je prépare une fiche que vous confirmez d&apos;un clic, en brouillon. Je
              réponds aussi à vos questions (factures, URSSAF, messages, bilan de l&apos;année) et je rédige vos e-mails de relance ou de réponse, prêts à copier.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {SUGGESTIONS.map((x) => (
                <button key={x} type="button" onClick={() => envoyer(x)} className="rounded-full border border-[#D5DEE8] bg-ciel px-3.5 py-2 text-left text-sm text-nuit hover:border-bleu hover:text-bleu">
                  {x}
                </button>
              ))}
            </div>
          </div>
        )}

        {s.bulles.map((b, i) =>
          b.role === "moi" ? (
            <div key={i} className="flex justify-end">
              <p className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-lg bg-bleu px-4 py-3 text-[15px] leading-relaxed text-white">{b.texte}</p>
            </div>
          ) : (
            <div key={i} className="flex max-w-[92%] flex-col">
              <div
                className={`rounded-3xl rounded-bl-lg px-4 py-3 text-[15px] leading-relaxed ${b.role === "erreur" ? "border border-[#F5C2C0] bg-[#FDF0EF] text-[#B42318]" : "border border-[#E3E9F0] bg-white text-[#2C4558]"}`}
              >
                <Texte texte={b.texte} />
              </div>
              {b.propositions?.map((id) => {
                const p = s.propositions.find((x) => x.id === id);
                return p ? <Fiche key={id} p={p} etat={s.fiches[id] ?? { statut: "attente" }} onConfirmer={() => confirmer(p)} onIgnorer={() => ignorer(p)} /> : null;
              })}
              {b.blocs?.map((x, j) =>
                x.genre === "texte" ? (
                  <BlocTexte key={j} b={x} />
                ) : (
                  <BlocIdees key={j} b={x} onChoisir={(titre, angle) => envoyer(`Rédige l'article « ${titre} ». Angle : ${angle}`)} />
                ),
              )}
            </div>
          ),
        )}

        {enCours && (
          <div className="flex items-center gap-2 self-start rounded-3xl rounded-bl-lg border border-[#E3E9F0] bg-white px-4 py-3 text-[15px] text-[#4A6178]" aria-live="polite">
            <span className="inline-flex gap-1" aria-hidden="true">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-bleu" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-vert [animation-delay:300ms]" />
            </span>
            {long ? "Je rédige, encore quelques secondes…" : "Je regarde…"}
          </div>
        )}
        <div ref={fin} />
      </div>

      {/* Zone de saisie, collée en bas (au-dessus de la barre d'onglets sur téléphone) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          envoyer(texte);
        }}
        className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-20 rounded-3xl border border-[#D5DEE8] bg-white p-2 shadow-[0_12px_40px_rgba(10,26,47,0.12)] lg:bottom-4"
      >
        {dictee.ecoute && (
          <p className="flex items-center gap-2 px-3 pt-1.5 text-sm font-medium text-[#B42318]" aria-live="polite">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#E5484D]" />
            Je vous écoute… touchez le micro pour arrêter
          </p>
        )}
        {dictee.erreur && <p className="px-3 pt-1.5 text-sm text-[#B42318]">{dictee.erreur}</p>}
        <div className="flex items-end gap-2">
          <label htmlFor="demande" className="sr-only">
            Votre demande
          </label>
          <textarea
            id="demande"
            ref={champ}
            rows={1}
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                envoyer(texte);
              }
            }}
            placeholder={dictee.disponible ? "Écrivez ou dictez votre demande…" : "Écrivez votre demande…"}
            className="max-h-40 min-h-[48px] flex-1 resize-none bg-transparent px-3 py-3 text-[16px] leading-6 text-nuit outline-none placeholder:text-[#8A9BB0]"
            style={{ fieldSizing: "content" } as React.CSSProperties}
          />
          {dictee.disponible && (
            <button
              type="button"
              onClick={dictee.basculer}
              aria-pressed={dictee.ecoute}
              aria-label={dictee.ecoute ? "Arrêter la dictée" : "Dicter"}
              className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors ${dictee.ecoute ? "bg-[#E5484D] text-white" : "bg-ciel text-nuit hover:bg-[#E8EFFF]"}`}
            >
              <Icone nom="micro" className="h-6 w-6" />
            </button>
          )}
          <button
            type="submit"
            disabled={enCours || !texte.trim()}
            aria-label="Envoyer"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-bleu text-white transition-colors hover:bg-[#1638A8] disabled:bg-[#C8D4E3]"
          >
            <Icone nom="envoyer" className="h-5 w-5" />
          </button>
        </div>
      </form>
      {s.bulles.length > 0 && (
        <button type="button" onClick={recommencer} className="mt-3 self-center text-sm font-medium text-[#4A6178] hover:text-nuit">
          Nouvelle conversation
        </button>
      )}
    </div>
  );
}
