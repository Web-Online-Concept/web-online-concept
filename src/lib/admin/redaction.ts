import "server-only";
import { generateText } from "ai";
import { lireJson, modeleIA } from "./ia";

// Rédaction assistée du blog : idées de sujets, article complet en français, prompt d'image de couverture, post X.
// Tout est proposé en brouillon ou affiché pour copie : Florent relit avant toute publication.

export type ArticleExistant = { titre: string; slug: string; extrait: string | null };
export type IdeeSujet = { titre: string; angle: string; interet: string; categorie: string };
export type ArticleRedige = { titre: string; slug: string; categorie: string; extrait: string; contenu: string };

// Faits établis sur le studio : les seuls que le modèle peut affirmer sans qu'on les lui donne
const FAITS_STUDIO = [
  "Studio de création web fondé en 2009, plus de 100 sites créés.",
  "Crée des sites, des outils et des applications sur mesure pour les professionnels (TPE, PME, indépendants).",
  "Édite aussi ses propres applications grand public, dont MemoDay, disponible sur l'App Store et Google Play.",
  "Travaille sur recommandation et sur demande, en France comme à l'étranger, en français, en anglais ou en espagnol.",
  "Utilise l'IA au quotidien et intègre des modèles comme Claude, ChatGPT, Gemini, Mistral et Grok dans ses projets.",
  "Son propre site existe en français, en anglais et en espagnol, avec un espace d'administration (devis acceptés en ligne, factures avec QR code de paiement, blog traduit avec l'IA puis relu).",
].join("\n- ");

const VOIX = `Règles d'écriture du studio :
- Le studio parle en « nous », jamais en « je ». Ne cite ni nom de personne, ni ville, ni le nom « Web Online Concept » dans le texte.
- Public : dirigeants de TPE et PME, indépendants, porteurs de projet. Langage clair, concret, sans jargon technique inutile ; un terme technique indispensable est expliqué en quelques mots.
- Ton résolument positif et confiant : montrer ce qui devient possible plutôt que ce qui manque. Pas de dramatisation, pas de peur.
- Le blog est une vitrine, pas un outil de vente : aucun tarif, aucun appel du type « contactez-nous » ou « parlons de votre projet », aucune promesse de délai.
- N'invente jamais de chiffre, de statistique, d'étude, de citation, de nom de client ni de cas concret. N'utilise que des connaissances générales sûres, les faits du studio listés ci-dessous et les notes fournies. En cas de doute sur une règle, une loi ou une date, reste général.
- Typographie française : guillemets « », apostrophes droites ('), pas de tiret cadratin.

Faits établis sur le studio :
- ${FAITS_STUDIO}`;

function contexteBlog(existants: ArticleExistant[]) {
  if (!existants.length) return "Le blog ne contient encore aucun article.";
  return `Articles déjà publiés sur le blog (titre, adresse, résumé) :\n${existants.map((a) => `- ${a.titre} (/blog/${a.slug}) : ${a.extrait ?? ""}`).join("\n")}`;
}

const maintenant = () => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "Europe/Paris" }).format(new Date());

export async function proposerSujetsIA(existants: ArticleExistant[], piste: string): Promise<IdeeSujet[]> {
  const { text } = await generateText({
    model: modeleIA(),
    maxOutputTokens: 3000,
    instructions: `Tu es le rédacteur en chef du blog d'un studio de création de sites et d'applications sur mesure.\n\n${VOIX}`,
    prompt: [
      `Nous sommes en ${maintenant()}.`,
      contexteBlog(existants),
      piste ? `Piste souhaitée pour ces idées : ${piste}` : "",
      "Propose 6 idées d'articles variées (guides pratiques, IA, choix d'un projet, applications, bonnes pratiques, sujets d'actualité durables pour les petites entreprises), utiles aux lecteurs et cohérentes avec le métier du studio.",
      "Aucune ne doit reprendre un article existant. Chaque titre est accrocheur, clair, au plus 80 caractères.",
      'Réponds uniquement par un tableau JSON : [{"titre": "...", "angle": "ce que l\'article explique, en une phrase", "interet": "pourquoi le lecteur va le lire, en une phrase", "categorie": "catégorie courte"}]',
    ]
      .filter(Boolean)
      .join("\n\n"),
  });
  const idees = lireJson<IdeeSujet[]>(text);
  return idees
    .filter((i) => i && i.titre)
    .slice(0, 6)
    .map((i) => ({ titre: String(i.titre).trim(), angle: String(i.angle ?? "").trim(), interet: String(i.interet ?? "").trim(), categorie: String(i.categorie ?? "").trim() }));
}

export async function redigerArticleIA(sujet: string, notes: string, existants: ArticleExistant[]): Promise<ArticleRedige> {
  const { text } = await generateText({
    model: modeleIA(),
    maxOutputTokens: 8000,
    instructions: `Tu rédiges les articles du blog d'un studio de création de sites et d'applications sur mesure, en français.\n\n${VOIX}`,
    prompt: [
      `Nous sommes en ${maintenant()}.`,
      `Sujet de l'article : ${sujet}`,
      notes ? `Notes et faits fournis par le studio (à utiliser en priorité, ce sont des faits établis) :\n${notes}` : "",
      contexteBlog(existants),
      `Consignes :
- Entre 700 et 1 000 mots, lecture d'environ 4 minutes.
- Une introduction de deux courts paragraphes qui pose la question du lecteur, puis 4 à 6 parties avec des intertitres en Markdown (## Intertitre), des listes à puces quand elles aident, du gras avec parcimonie.
- Pas de titre principal (# …) dans le texte : le titre est fourni à part.
- Si un article existant s'y prête vraiment, un lien interne au plus, au format [texte du lien](/blog/adresse).
- Termine par une courte partie « En résumé », puis une dernière ligne seule : Vous l'imaginez. Nous le réalisons.
- Adresse : courte, en minuscules, mots séparés par des tirets, sans accents.
- Résumé : une ou deux phrases, 220 caractères au plus.
- Catégorie : courte (deux ou trois mots).`,
      'Réponds uniquement par un objet JSON : {"titre": "...", "slug": "...", "categorie": "...", "extrait": "...", "contenu": "texte en Markdown"}',
    ]
      .filter(Boolean)
      .join("\n\n"),
  });
  const a = lireJson<Partial<ArticleRedige>>(text);
  if (!a.titre || !a.contenu) throw new Error("Article incomplet dans la réponse du modèle.");
  return {
    titre: String(a.titre).trim(),
    slug: String(a.slug ?? "").trim(),
    categorie: String(a.categorie ?? "").trim() || "IA",
    extrait: String(a.extrait ?? "").trim(),
    contenu: String(a.contenu),
  };
}

export async function promptImageIA(article: { titre: string; extrait: string; contenu: string }): Promise<string> {
  const { text } = await generateText({
    model: modeleIA(),
    maxOutputTokens: 1200,
    instructions:
      "Tu es directeur artistique. Tu écris, en français, des prompts pour un générateur d'images (ChatGPT, Midjourney…) afin de créer la couverture d'un article de blog. Réponds uniquement par le prompt, sans titre ni commentaire.",
    prompt: `Article :
Titre : ${article.titre}
Résumé : ${article.extrait}
Début du texte : ${article.contenu.slice(0, 1500)}

Contraintes du prompt :
- Une scène originale et concrète qui illustre le sujet par une métaphore visuelle forte, pas une capture d'interface générique.
- Photographie réaliste ou rendu 3D réaliste, format paysage 16:9, haute définition, éclairage cinématographique, faible profondeur de champ.
- Palette de la marque : bleu nuit profond (#0A1A2F), bleu électrique (#1F5EFF), cyan (#00B4D8), touches de vert émeraude (#2BD47D).
- Si une personne apparaît : professionnel en tenue chic décontractée, vu de dos ou de trois quarts, visage non visible, mains réalistes.
- Sujet principal centré, rien d'important près des bords (l'image sera recadrée).
- Aucun texte lisible, aucun logo, aucune marque visible, pas de filigrane.
- Entre 90 et 160 mots, en un seul paragraphe.`,
  });
  return text.trim();
}

// Texte du post X sans le lien (le lien est ajouté par l'admin) : 220 caractères au plus pour tenir en 280 avec le lien
export async function postXIA(article: { titre: string; extrait: string; contenu: string }): Promise<string> {
  const { text } = await generateText({
    model: modeleIA(),
    maxOutputTokens: 600,
    instructions:
      "Tu écris des posts X (Twitter) en français pour annoncer les articles du blog d'un studio de création de sites et d'applications. Le studio parle en « nous ». Réponds uniquement par le texte du post, sans le lien, sans guillemets autour.",
    prompt: `Article :
Titre : ${article.titre}
Résumé : ${article.extrait}
Début du texte : ${article.contenu.slice(0, 1200)}

Contraintes :
- 200 caractères au plus, espaces et émojis compris.
- Une accroche (question ou constat) qui donne envie de lire, puis une phrase sur ce que l'article apporte.
- Un seul émoji au plus, en fin de post (par exemple 👇). Pas de hashtag.
- Aucun tarif, aucun appel à nous contacter.`,
  });
  return text.trim().replace(/^["«]\s*|\s*["»]$/g, "");
}
