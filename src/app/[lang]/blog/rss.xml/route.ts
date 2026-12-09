import { articlesPublies } from "@/lib/articles";
import { SITE } from "@/lib/contenu";
import { chemin, estLangue, HREFLANG } from "@/lib/i18n/chemins";

// Flux RSS du blog dans chaque langue (/blog/rss.xml, /en/blog/rss.xml, /es/blog/rss.xml) : lecteurs de flux,
// agrégateurs et moteurs y découvrent les nouveaux articles dès leur publication.

const TEXTES = {
  fr: { titre: "Blog de Web Online Concept", description: "IA, développement web, applications et coulisses des projets." },
  en: { titre: "Web Online Concept blog", description: "AI, web development, apps and behind-the-scenes stories." },
  es: { titre: "Blog de Web Online Concept", description: "IA, desarrollo web, aplicaciones y entresijos de los proyectos." },
};

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET(_r: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const l = estLangue(lang) ? lang : "fr";
  const articles = await articlesPublies(l);
  const blog = `${SITE.url}${chemin(l, "blog")}`;
  const x = TEXTES[l];
  const items = articles
    .map((a) => {
      const url = `${SITE.url}${chemin(l, "blog", a.slug)}`;
      const image = a.image_url ? new URL(a.image_url, SITE.url).toString() : null;
      return [
        "<item>",
        `<title>${xml(a.titre)}</title>`,
        `<link>${url}</link>`,
        `<guid isPermaLink="true">${url}</guid>`,
        a.publie_le ? `<pubDate>${new Date(a.publie_le).toUTCString()}</pubDate>` : "",
        a.categorie ? `<category>${xml(a.categorie)}</category>` : "",
        `<description>${xml(a.extrait ?? "")}</description>`,
        image ? `<enclosure url="${xml(image)}" type="image/${image.endsWith(".png") ? "png" : image.endsWith(".jpg") || image.endsWith(".jpeg") ? "jpeg" : "webp"}" length="0"/>` : "",
        "</item>",
      ]
        .filter(Boolean)
        .join("");
    })
    .join("\n");
  const corps = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${xml(x.titre)}</title>
<link>${blog}</link>
<description>${xml(x.description)}</description>
<language>${HREFLANG[l]}</language>
<atom:link href="${blog}/rss.xml" rel="self" type="application/rss+xml"/>
${articles[0]?.publie_le ? `<lastBuildDate>${new Date(articles[0].publie_le).toUTCString()}</lastBuildDate>` : ""}
${items}
</channel>
</rss>`;
  return new Response(corps, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=600, s-maxage=600" },
  });
}
