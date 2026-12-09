import type { MetadataRoute } from "next";
import { articlesPublies } from "@/lib/articles";
import { REALISATIONS, SITE } from "@/lib/contenu";
import { chemin, HREFLANG, LANGUES, SEGMENTS, type Langue, type Page } from "@/lib/i18n/chemins";

// Plan du site : chaque page dans chaque langue, avec ses versions linguistiques (hreflang), ses images
// (captures des réalisations, couvertures des articles) et sa date de mise à jour quand elle est connue
type Versions = Partial<Record<Langue, string>>;

const absolue = (src: string) => new URL(src, SITE.url).toString();

function entrees(v: Versions, options: { lastModified?: string; images?: string[] } = {}): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(
    LANGUES.filter((l) => v[l]).map((l) => [HREFLANG[l], `${SITE.url}${v[l]}`]),
  );
  if (v.fr) languages["x-default"] = `${SITE.url}${v.fr}`;
  return LANGUES.filter((l) => v[l]).map((l) => ({
    url: `${SITE.url}${v[l]}`,
    ...(options.lastModified ? { lastModified: options.lastModified } : {}),
    ...(options.images?.length ? { images: options.images.map(absolue) } : {}),
    alternates: { languages },
  }));
}

const partout = (page?: Page, suite?: string) =>
  Object.fromEntries(LANGUES.map((l) => [l, chemin(l, page, suite)])) as Versions;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = [undefined, ...(Object.keys(SEGMENTS) as Page[])];
  const articles = await articlesPublies("fr");
  const dernierArticle = articles[0]?.publie_le ?? undefined;
  return [
    ...pages.flatMap((p) => entrees(partout(p), p === "blog" ? { lastModified: dernierArticle } : {})),
    ...REALISATIONS.flatMap((r) => entrees(partout("realisations", r.slug), { images: (r.visuels ?? []).map((v) => v.src) })),
    ...articles.flatMap((a) =>
      entrees(
        Object.fromEntries(Object.entries(a.slugs).map(([l, s]) => [l, chemin(l as Langue, "blog", s)])),
        { lastModified: a.modifie_le ?? a.publie_le ?? undefined, images: a.image_url ? [a.image_url] : [] },
      ),
    ),
  ];
}
