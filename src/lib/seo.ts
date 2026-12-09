import type { Metadata } from "next";
import { SITE } from "@/lib/contenu";
import { chemin, HREFLANG, LANGUES, LOCALES_OG, type Langue, type Page } from "@/lib/i18n/chemins";

// Adresses d'une même page dans chaque langue (balises hreflang), x-default = français
export type Versions = Record<Langue, string>;

export function versions(page?: Page, suite?: string | Record<Langue, string>): Versions {
  return Object.fromEntries(
    LANGUES.map((l) => [l, chemin(l, page, typeof suite === "string" ? suite : suite?.[l])]),
  ) as Versions;
}

export function alternatesLangues(v: Versions) {
  return { ...Object.fromEntries(LANGUES.map((l) => [HREFLANG[l], v[l]])), "x-default": v.fr };
}

type Image = { url: string; width: number; height: number; alt: string };

// Métadonnées d'une page : titre, description, adresse canonique, versions linguistiques et aperçu de partage.
// titreAbsolu : titre déjà complet, sans le suffixe « | Web Online Concept » (Google affiche le nom du site à part).
export function metaPage(
  l: Langue,
  titre: string,
  description: string,
  v: Versions,
  options: { image?: Image; titreAbsolu?: boolean; flux?: string } = {},
): Metadata {
  const adresse = v[l];
  const image = options.image ?? IMAGE_PARTAGE;
  // Au-delà d'environ 65 caractères, Google coupe le titre : le nom du site (affiché à part) est alors retiré
  const absolu = options.titreAbsolu || `${titre} | ${SITE.nom}`.length > 65;
  const titrePartage = absolu ? titre : `${titre} | ${SITE.nom}`;
  return {
    title: absolu ? { absolute: titre } : titre,
    description,
    alternates: {
      canonical: adresse,
      languages: alternatesLangues(v),
      ...(options.flux ? { types: { "application/rss+xml": options.flux } } : {}),
    },
    openGraph: {
      type: "website",
      locale: LOCALES_OG[l],
      alternateLocale: LANGUES.filter((x) => x !== l).map((x) => LOCALES_OG[x]),
      siteName: SITE.nom,
      title: titrePartage,
      description,
      url: adresse,
      images: [image],
    },
    twitter: { card: "summary_large_image", title: titrePartage, description, images: [image.url] },
  };
}

// Image de partage par défaut (1200 × 630)
export const IMAGE_PARTAGE: Image = { url: "/opengraph-image.png", width: 1200, height: 630, alt: "Web Online Concept" };

// Identifiant de l'entreprise dans les données structurées (référencé par toutes les pages)
export const ID_ENTREPRISE = `${SITE.url}/#entreprise`;
export const ID_SITE = `${SITE.url}/#site`;

export function jsonLd(donnees: object) {
  return { __html: JSON.stringify(donnees).replace(/</g, "\\u003c") };
}

const ACCUEIL = { fr: "Accueil", en: "Home", es: "Inicio" };

// Fil d'Ariane (BreadcrumbList) : l'accueil, puis chaque niveau [nom, adresse relative]
export function filAriane(l: Langue, niveaux: [string, string][]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [[ACCUEIL[l], chemin(l)] as [string, string], ...niveaux].map(([name, adresse], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: `${SITE.url}${adresse}`,
    })),
  };
}

// Page web décrite pour les moteurs : type (WebPage, AboutPage, ContactPage, CollectionPage…), langue, site
export function pageWeb(l: Langue, type: string, nom: string, description: string, adresse: string, extra: object = {}) {
  return {
    "@type": type,
    "@id": `${SITE.url}${adresse}#page`,
    url: `${SITE.url}${adresse}`,
    name: nom,
    description,
    inLanguage: HREFLANG[l],
    isPartOf: { "@id": ID_SITE },
    about: { "@id": ID_ENTREPRISE },
    ...extra,
  };
}

// Description courte pour les moteurs : coupe proprement à la fin d'un mot, sous la longueur maximale
export function resume(texte: string, max = 158) {
  const t = texte.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const coupe = t.slice(0, max - 1);
  return `${coupe.slice(0, coupe.lastIndexOf(" ")).replace(/[\s,;:.]+$/, "")}…`;
}
