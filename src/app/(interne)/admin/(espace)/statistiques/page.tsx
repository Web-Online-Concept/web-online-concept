import { Suspense } from "react";
import { Icone } from "@/components/admin/Icones";
import { Alerte, Carte, Chargement, Chiffre, Filtres, TitreCarte, TitrePage, Vide, classeBoutonSecondaire } from "@/components/admin/ui";
import { Drapeau } from "@/components/site/Langue";
import { exigerAdmin } from "@/lib/admin/acces";
import { statistiques, type Jour } from "@/lib/admin/statistiques";
import { REALISATIONS } from "@/lib/contenu";

export const metadata = { title: "Statistiques" };

type Sp = { p?: string };

const PERIODES = [
  { jours: 7, libelle: "7 jours" },
  { jours: 30, libelle: "30 jours" },
  { jours: 90, libelle: "90 jours" },
];

const entier = (n: number) => new Intl.NumberFormat("fr-FR").format(n);
const dateCourte = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z"));
const dateLongue = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z"));

const noms = new Intl.DisplayNames(["fr"], { type: "region" });
const nomPays = (code: string) => {
  if (!/^[A-Z]{2}$/i.test(code)) return code || "Inconnu";
  try {
    return noms.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
};

const APPAREILS: Record<string, string> = { desktop: "Ordinateur", mobile: "Téléphone", tablet: "Tablette" };
const LANGUES: Record<string, string> = { fr: "Français", en: "Anglais", es: "Espagnol" };

// Pages du site, nommées comme dans le menu (sinon l'adresse telle quelle)
const PAGES: Record<string, string> = {
  "/": "Accueil",
  "/realisations": "Réalisations",
  "/capacites": "Capacités",
  "/methode": "Méthode",
  "/a-propos": "À propos",
  "/blog": "Blog",
  "/faq": "FAQ",
  "/contact": "Contact",
  "/mentions-legales": "Mentions légales",
  "/confidentialite": "Confidentialité",
  "/en": "Accueil (anglais)",
  "/es": "Accueil (espagnol)",
  "/en/work": "Réalisations (anglais)",
  "/es/proyectos": "Réalisations (espagnol)",
  "/en/capabilities": "Capacités (anglais)",
  "/es/capacidades": "Capacités (espagnol)",
  "/en/about": "À propos (anglais)",
  "/es/nosotros": "À propos (espagnol)",
  "/en/contact": "Contact (anglais)",
  "/es/contacto": "Contact (espagnol)",
};
const NOMS_REALISATIONS = new Map(REALISATIONS.map((r) => [r.slug, r.nom]));
const nomPage = (chemin: string) => {
  if (!chemin.startsWith("/")) return "Autres pages"; // groupe « Others » de l'API
  if (PAGES[chemin]) return PAGES[chemin];
  const fiche = /^(?:\/en\/work|\/es\/proyectos|\/realisations)\/([^/]+)$/.exec(chemin);
  const nom = fiche && NOMS_REALISATIONS.get(fiche[1]);
  if (nom) return `Réalisation : ${nom}${chemin.startsWith("/en") ? " (anglais)" : chemin.startsWith("/es") ? " (espagnol)" : ""}`;
  return chemin;
};
// Provenance vide : adresse tapée, favori ou lien sans référent ; « Others » : sites regroupés par l'API au-delà du classement
const nomProvenance = (hote: string) => (hote === "" ? "Accès direct" : hote === "Others" ? "Autres sites" : hote);

// Fréquentation jour par jour : barres des visiteurs, détail au survol
function Courbe({ jours }: { jours: Jour[] }) {
  const max = Math.max(1, ...jours.map((j) => j.visiteurs));
  const reperes = new Set([0, Math.floor((jours.length - 1) / 2), jours.length - 1]);
  return (
    <div>
      <div className="flex h-40 items-end gap-[2px] sm:gap-1" role="img" aria-label="Visiteurs du site chaque jour de la période">
        {jours.map((j, i) => {
          const h = j.visiteurs ? Math.max(4, Math.round((j.visiteurs / max) * 100)) : 0;
          const dernier = i === jours.length - 1;
          return (
            <div
              key={j.jour}
              className="flex h-full flex-1 items-end"
              title={`${dateLongue(j.jour)} : ${entier(j.visiteurs)} visiteur${j.visiteurs > 1 ? "s" : ""}, ${entier(j.pages)} page${j.pages > 1 ? "s" : ""} vue${j.pages > 1 ? "s" : ""}`}
            >
              {h ? (
                <div
                  className={`w-full rounded-t-md rounded-b-sm ${
                    dernier
                      ? "bg-[linear-gradient(180deg,#2BD47D,#00B4D8_45%,#1F5EFF)] shadow-[0_0_18px_-4px_rgba(0,180,216,0.9)]"
                      : "bg-[linear-gradient(180deg,rgba(0,180,216,0.8),rgba(31,94,255,0.6))]"
                  }`}
                  style={{ height: `${h}%` }}
                />
              ) : (
                <div className="h-1 w-full rounded-full bg-white/10" />
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex text-[11px] font-medium text-[#6F86A0]">
        {jours.map((j, i) => (
          <span key={j.jour} className="flex-1 whitespace-nowrap text-center first:text-left last:text-right">
            {reperes.has(i) ? dateCourte(j.jour) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

// Liste classée : libellé, barre proportionnelle, nombre
function Classement({ lignes, libelle, valeur = "visiteurs", vide }: { lignes: { cle: string; nom: React.ReactNode; visiteurs: number; pages: number }[]; libelle: string; valeur?: "visiteurs" | "pages"; vide: string }) {
  if (!lignes.length) return <p className="rounded-xl bg-ciel px-4 py-6 text-center text-[15px] text-[#4A6178]">{vide}</p>;
  const max = Math.max(1, ...lignes.map((l) => l[valeur]));
  return (
    <ul className="flex flex-col gap-1" aria-label={libelle}>
      {lignes.map((l) => (
        <li key={l.cle} className="relative overflow-hidden rounded-lg px-3 py-2">
          <span className="absolute inset-y-0 left-0 rounded-lg bg-[#E8EFFF]" style={{ width: `${Math.max(2, (l[valeur] / max) * 100)}%` }} aria-hidden="true" />
          <span className="relative flex items-center justify-between gap-3 text-[15px]">
            <span className="min-w-0 truncate text-nuit">{l.nom}</span>
            <span className="shrink-0 font-semibold tabular-nums text-nuit">{entier(l[valeur])}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

async function Contenu({ searchParams }: { searchParams: Promise<Sp> }) {
  await exigerAdmin();
  const sp = await searchParams;
  const jours = PERIODES.find((p) => String(p.jours) === sp.p)?.jours ?? 30;
  const s = await statistiques(jours);

  const entete = (
    <TitrePage titre="Statistiques du site" description="Fréquentation de web-online-concept.com, mesurée sans cookie par Vercel Web Analytics.">
      <a href="https://vercel.com/web-online-concept/web-online-concept/analytics" target="_blank" rel="noopener noreferrer" className={classeBoutonSecondaire}>
        <Icone nom="site" className="h-[18px] w-[18px]" />
        Ouvrir dans Vercel
      </a>
    </TitrePage>
  );

  if (s.etat === "non-configure") {
    return (
      <>
        {entete}
        <Carte>
          <TitreCarte>Encore une étape pour afficher les chiffres ici</TitreCarte>
          <ol className="flex list-decimal flex-col gap-2.5 pl-5 text-[15px] leading-relaxed text-[#2C4558]">
            <li>
              Sur vercel.com, dans les réglages de votre compte, rubrique Tokens, créez un jeton d&apos;accès limité à l&apos;équipe Web Online Concept.
            </li>
            <li>
              Dans le projet du site sur Vercel (Settings, Environment Variables), ajoutez la variable <code className="rounded bg-ciel px-1.5 py-0.5 text-[14px]">VERCEL_ANALYTICS_TOKEN</code> avec ce jeton, pour Production et Preview, en la marquant comme sensible.
            </li>
            <li>Redéployez le site : les statistiques apparaîtront sur cette page.</li>
          </ol>
          <p className="mt-4 text-sm text-[#4A6178]">Manque : {s.manque.join(", ")}.</p>
        </Carte>
      </>
    );
  }

  if (s.etat === "erreur") {
    return (
      <>
        {entete}
        <Alerte ton="erreur">{s.message}</Alerte>
      </>
    );
  }

  const parVisite = s.visiteurs ? (s.pages / s.visiteurs).toFixed(1).replace(".", ",") : "0";
  const hier = s.parJour[s.parJour.length - 2];
  const aujourd = s.parJour[s.parJour.length - 1];

  return (
    <>
      {entete}
      <div className="mb-5">
        <Filtres
          libelle="Période"
          options={PERIODES.map((p) => ({ href: `/admin/statistiques?p=${p.jours}`, libelle: p.libelle, actif: p.jours === jours }))}
        />
      </div>

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Chiffre libelle={`Visiteurs sur ${jours} jours`} valeur={entier(s.visiteurs)} icone="clients" detail={`Aujourd'hui : ${entier(aujourd?.visiteurs ?? 0)} · hier : ${entier(hier?.visiteurs ?? 0)}`} />
        <Chiffre libelle="Pages vues" valeur={entier(s.pages)} icone="oeil" ton="cyan" />
        <Chiffre libelle="Pages par visiteur" valeur={parVisite} icone="stats" ton="vert" />
      </div>

      <section className="mb-5 rounded-2xl bg-nuit p-5 text-white shadow-[0_20px_40px_-30px_rgba(10,26,47,0.9)] sm:p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[17px] font-semibold">Visiteurs jour par jour</h2>
          <p className="text-sm text-[#93A6BB]">
            Du {dateCourte(s.depuis)} au {dateCourte(s.jusqua)}
          </p>
        </div>
        {s.visiteurs ? <Courbe jours={s.parJour} /> : <p className="py-10 text-center text-[15px] text-[#B8C6D6]">Pas encore de visite enregistrée sur cette période.</p>}
      </section>

      {s.pages ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Carte>
            <TitreCarte sousTitre="Pages vues">Pages les plus consultées</TitreCarte>
            <Classement
              libelle="Pages les plus consultées"
              valeur="pages"
              vide="Aucune page vue."
              lignes={s.pagesVues.map((l) => ({ ...l, nom: <span title={l.cle}>{nomPage(l.cle)}</span> }))}
            />
          </Carte>
          <Carte>
            <TitreCarte sousTitre="Visiteurs">D&apos;où viennent les visiteurs</TitreCarte>
            <Classement libelle="Provenance des visiteurs" vide="Aucune provenance connue." lignes={s.provenances.map((l) => ({ ...l, nom: nomProvenance(l.cle) }))} />
          </Carte>
          <Carte>
            <TitreCarte sousTitre="Visiteurs">Pays</TitreCarte>
            <Classement libelle="Pays des visiteurs" vide="Aucun pays connu." lignes={s.pays.map((l) => ({ ...l, nom: nomPays(l.cle) }))} />
          </Carte>
          <div className="flex flex-col gap-5">
            <Carte>
              <TitreCarte sousTitre="Visiteurs">Appareils</TitreCarte>
              <Classement libelle="Appareils des visiteurs" vide="Aucun appareil connu." lignes={s.appareils.map((l) => ({ ...l, nom: APPAREILS[l.cle] ?? (l.cle || "Inconnu") }))} />
            </Carte>
            <Carte>
              <TitreCarte sousTitre="Pages vues, d'après l'adresse de la page">Langue du site</TitreCarte>
              <Classement
                libelle="Langue des pages vues"
                valeur="pages"
                vide="Aucune page vue."
                lignes={s.langues.map((l) => ({
                  ...l,
                  nom: (
                    <span className="inline-flex items-center gap-2">
                      <Drapeau l={l.cle as "fr" | "en" | "es"} className="h-[18px] w-[18px]" />
                      {LANGUES[l.cle]}
                    </span>
                  ),
                }))}
              />
            </Carte>
          </div>
        </div>
      ) : (
        <Vide icone="stats">Les détails (pages, provenance, pays, appareils) s&apos;afficheront dès les premières visites.</Vide>
      )}

      <p className="mt-6 text-sm leading-relaxed text-[#4A6178]">
        Visites de la version en ligne uniquement (ni la préversion, ni vos essais en local). Sans cookie, un visiteur est reconnu pour la journée seulement : s&apos;il revient un autre jour, il compte à nouveau.
      </p>
    </>
  );
}

export default function Statistiques({ searchParams }: PageProps<"/admin/statistiques">) {
  return (
    <Suspense fallback={<Chargement />}>
      <Contenu searchParams={searchParams as Promise<Sp>} />
    </Suspense>
  );
}
