import "server-only";
import { generateText } from "ai";
import { lireJson, modeleIA } from "./ia";

// Traduction d'un article du blog (français vers anglais ou espagnol) par un modèle d'IA (voir ia.ts).

export type ChampsArticle = { titre: string; extrait: string; categorie: string; contenu: string };

const CATEGORIES: Record<"en" | "es", Record<string, string>> = {
  en: { IA: "AI", Développement: "Development", Applications: "Apps", Méthode: "Method", Réalisations: "Projects", Actualité: "News" },
  es: { IA: "IA", Développement: "Desarrollo", Applications: "Aplicaciones", Méthode: "Método", Réalisations: "Proyectos", Actualité: "Actualidad" },
};

const CONSIGNES: Record<"en" | "es", string> = {
  en: "Translate into natural, idiomatic US English, as a native copywriter would write it for a business audience.",
  es: "Traduce al español de España, natural y fluido, como lo escribiría un redactor nativo para un público profesional. Trata siempre al lector de « usted ».",
};

export async function traduireArticle(source: ChampsArticle, langue: "en" | "es"): Promise<ChampsArticle> {
  const { text } = await generateText({
    model: modeleIA(),
    maxOutputTokens: 12000,
    instructions: [
      "You translate blog articles for Web Online Concept, a web development and AI studio that writes in the first person plural (« nous »).",
      CONSIGNES[langue],
      "Rules:",
      "- Keep the Markdown structure exactly: headings, lists, bold, italics, links, images, tables, line breaks.",
      "- Never change URLs, image paths or code. Translate link texts and image alt texts.",
      "- Keep illustration markers such as [[schema-1]] exactly as they are, on their own line, at the same place.",
      "- Keep brand and product names as they are (Web Online Concept, MemoDay, ChatGPT, Claude, Perplexity, Google…).",
      "- Adapt French typography to the target language (no space before ? ! : ;).",
      "- Do not add, remove or summarise anything.",
      'Answer with a single JSON object and nothing else: {"titre": "...", "extrait": "...", "categorie": "...", "contenu": "..."}',
    ].join("\n"),
    prompt: JSON.stringify(source),
  });
  const objet = lireJson<Partial<ChampsArticle>>(text);
  return {
    titre: String(objet.titre ?? "").trim(),
    extrait: String(objet.extrait ?? "").trim(),
    categorie: CATEGORIES[langue][source.categorie] ?? String(objet.categorie ?? source.categorie).trim(),
    contenu: String(objet.contenu ?? ""),
  };
}

export function slugifier(t: string) {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "-")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

// Dans une traduction, les liens vers les articles du blog français (/blog/slug) pointent vers leur version
// dans la langue de la traduction, quand elle existe (/en/blog/slug-anglais).
export function relierLiensInternes(contenu: string, langue: "en" | "es", correspondances: Map<string, string>) {
  return contenu.replace(/\]\(\/blog\/([a-z0-9-]+)\)/g, (tout, slug: string) => {
    const traduit = correspondances.get(slug);
    return traduit ? `](/${langue}/blog/${traduit})` : tout;
  });
}

// Schémas dessinés par le site : la version française d'un schéma (…-fr.webp) a ses versions -en et -es au même endroit
export function schemasDansLaLangue(contenu: string, langue: "en" | "es") {
  return contenu.replace(/(\/blog\/schemas\/[a-z0-9-]+-\d+)-fr\.webp/g, `$1-${langue}.webp`);
}
