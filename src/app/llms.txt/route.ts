import { CAPACITES, ENGAGEMENTS, FAQ, PROJETS_SUR_MESURE, SITE, SITES_CLIENTS } from "@/lib/contenu";
import { articlesPublies } from "@/lib/articles";
import { chemin } from "@/lib/i18n/chemins";

// Présentation du studio au format llms.txt, lue par les assistants et moteurs d'IA
export async function GET() {
  const articles = await articlesPublies("fr");
  const lignes = [
    `# ${SITE.nom}`,
    "",
    `> Studio de développement web et d'intelligence artificielle, depuis 2009. ${SITE.sousTitre}`,
    "",
    "Interlocuteur unique, de la première idée à la mise en ligne et au suivi. Le studio travaille sur recommandation et sur demande privée, en France comme à l'étranger, en français, en anglais et en espagnol.",
    "",
    `Le site existe en trois langues : [français](${SITE.url}/), [English](${SITE.url}${chemin("en")}), [español](${SITE.url}${chemin("es")}).`,
    "",
    "## Capacités",
    ...CAPACITES.map((c) => `- ${c.titre} : ${c.texte}`),
    "",
    "## Engagements",
    ...ENGAGEMENTS.map((e) => `- ${e.titre} : ${e.texte}`),
    "",
    "## Projets sur mesure",
    ...PROJETS_SUR_MESURE.map((r) => `- [${r.nom}](${SITE.url}/realisations/${r.slug}) : ${r.type}. ${r.accroche}`),
    "",
    "## Sites créés et suivis pour des clients",
    ...SITES_CLIENTS.map((r) => `- [${r.nom}](${SITE.url}/realisations/${r.slug}) : ${r.resume?.activite ?? r.type}${r.resume?.lieu ? ` (${r.resume.lieu})` : ""}.`),
    "",
    "## Questions fréquentes",
    ...FAQ.map((q) => `- ${q.question} ${q.reponse}`),
    "",
    ...(articles.length
      ? [
          "## Articles du blog",
          ...articles.map((a) => `- [${a.titre}](${SITE.url}${chemin("fr", "blog", a.slug)}) : ${a.extrait}`),
          `- Flux RSS : ${SITE.url}/blog/rss.xml`,
          "",
        ]
      : []),
    "## Pages",
    `- [Capacités](${SITE.url}/capacites)`,
    `- [Méthode](${SITE.url}/methode)`,
    `- [Réalisations](${SITE.url}/realisations)`,
    `- [À propos](${SITE.url}/a-propos)`,
    `- [Questions fréquentes](${SITE.url}/faq)`,
    `- [Blog](${SITE.url}/blog)`,
    `- [Contact](${SITE.url}/contact)`,
    "",
  ];
  return new Response(lignes.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
