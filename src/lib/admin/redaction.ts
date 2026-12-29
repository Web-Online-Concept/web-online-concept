import "server-only";
import { generateText } from "ai";
import { lireJson, modeleIA } from "./ia";
import { ICONES, schemaValide, type SchemaArticle } from "./schemas";

// Rédaction assistée du blog : idées de sujets, article complet en français, prompt d'image de couverture, post X.
// Tout est proposé en brouillon ou affiché pour copie : Florent relit avant toute publication.

export type ArticleExistant = { titre: string; slug: string; extrait: string | null };
export type IdeeSujet = { titre: string; angle: string; interet: string; categorie: string };
export type ArticleRedige = { titre: string; slug: string; categorie: string; extrait: string; contenu: string; schemas: SchemaArticle[] };

// Schémas illustrés insérés dans l'article (dessinés par le site, voir schemas.tsx) : description pour le modèle
const CONSIGNES_SCHEMAS = `Illustrations : l'article contient exactement deux schémas, comme les infographies d'un magazine.
- Place chacun par un repère seul sur sa ligne, [[schema-1]] puis [[schema-2]], dans deux parties différentes, après un paragraphe qu'il illustre (jamais juste sous un intertitre, jamais à la fin).
- Un schéma résume visuellement une idée de sa partie : il ne recopie pas une liste du texte mot pour mot.
- Varie les types. Types possibles :
  • "parcours" : 2 ou 3 entrées → un élément central → 2 ou 3 résultats (le dernier résultat est mis en avant) : {"type":"parcours","titre","sousTitre","entrees":[{"titre","texte","icone"}],"centre":{"titre","texte"},"sorties":[{"titre","texte","icone"}]}
  • "cartes" : 2 à 4 cartes côte à côte, avec étiquettes courtes et statut facultatifs : {"type":"cartes","titre","sousTitre","cartes":[{"titre","texte","icone","etiquettes":["…"],"statut":{"texte","ton":"vert"|"bleu"}}]}
  • "etapes" : 3 à 5 étapes numérotées, seulement pour une vraie suite ordonnée : {"type":"etapes","titre","sousTitre","etapes":[{"titre","texte"}]}
  • "comparaison" : deux colonnes de 3 à 5 points, la seconde mise en avant : {"type":"comparaison","titre","sousTitre","colonnes":[{"titre","points":["…"]},{"titre","points":["…"]}]}
- Textes très courts : titre du schéma 45 caractères au plus, sous-titre 90, titre d'élément 26, texte d'élément 55, point de comparaison 45, étiquette 14.
- Icônes possibles (champ "icone") : ${ICONES.join(", ")}.
- Chaque schéma a aussi un champ "alt" : une phrase qui décrit le schéma pour les lecteurs d'écran.`;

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
- Le blog est publié en français, en anglais et en espagnol et lu dans le monde entier : choisis des sujets utiles à un dirigeant de petite entreprise quel que soit son pays. Évite les sujets propres à un seul pays (loi, réforme, fiscalité ou démarche françaises par exemple), sauf si la piste fournie le demande expressément.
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
      "Propose 6 idées d'articles variées (guides pratiques, IA, choix d'un projet, applications, bonnes pratiques, sujets d'actualité durables pour les petites entreprises), utiles aux lecteurs et cohérentes avec le métier du studio. Chaque idée doit intéresser un lecteur de n'importe quel pays : aucune idée propre à la France ou à un autre pays.",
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
    maxOutputTokens: 10000,
    instructions: `Tu rédiges les articles du blog d'un studio de création de sites et d'applications sur mesure, en français.\n\n${VOIX}`,
    prompt: [
      `Nous sommes en ${maintenant()}.`,
      `Sujet de l'article : ${sujet}`,
      notes ? `Notes et faits fournis par le studio (à utiliser en priorité, ce sont des faits établis) :\n${notes}` : "",
      contexteBlog(existants),
      CONSIGNES_SCHEMAS,
      `Consignes :
- Entre 700 et 1 000 mots, lecture d'environ 4 minutes.
- Une introduction de deux courts paragraphes qui pose la question du lecteur, puis 4 à 6 parties avec des intertitres en Markdown (## Intertitre), des listes à puces quand elles aident, du gras avec parcimonie.
- Pas de titre principal (# …) dans le texte : le titre est fourni à part.
- Si un article existant s'y prête vraiment, un lien interne au plus, au format [texte du lien](/blog/adresse).
- Termine par une courte partie « En résumé », puis une dernière ligne seule : Vous l'imaginez. Nous le réalisons.
- Adresse : courte, en minuscules, mots séparés par des tirets, sans accents.
- Résumé : une ou deux phrases, 220 caractères au plus.
- Catégorie : courte (deux ou trois mots).`,
      'Réponds uniquement par un objet JSON : {"titre": "...", "slug": "...", "categorie": "...", "extrait": "...", "contenu": "texte en Markdown avec les repères [[schema-1]] et [[schema-2]]", "schemas": [schéma 1, schéma 2]}',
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
    ...(() => {
      const schemas = (Array.isArray(a.schemas) ? a.schemas : []).map(schemaValide).filter((x): x is SchemaArticle => x !== null).slice(0, 3);
      return { schemas, contenu: assurerReperes(String(a.contenu), schemas.length) };
    })(),
  };
}

// Repère oublié par le modèle : placé après le premier paragraphe de la partie suivante (partie 2 pour le schéma 1…)
export function assurerReperes(contenu: string, n: number) {
  let c = contenu;
  for (let i = 1; i <= n; i++) {
    if (c.includes(`[[schema-${i}]]`)) continue;
    const blocs = c.split(/\n{2,}/);
    const titres = blocs.map((b, j) => (b.startsWith("## ") ? j : -1)).filter((j) => j >= 0);
    const t = titres[Math.min(i, titres.length - 1)] ?? -1;
    // Premier paragraphe ordinaire après l'intertitre (ni liste, ni image, ni intertitre)
    let k = t + 1;
    while (k < blocs.length && (/^(#|-|\*|!\[|\d+\.)/.test(blocs[k]) || blocs[k].includes("[[schema-"))) k++;
    if (t < 0 || k >= blocs.length) blocs.push(`[[schema-${i}]]`);
    else blocs.splice(k + 1, 0, `[[schema-${i}]]`);
    c = blocs.join("\n\n");
  }
  return c;
}

// Traduit les textes des schémas (structure, types, icônes et tons inchangés)
export async function traduireSchemas(schemas: SchemaArticle[], langue: "en" | "es"): Promise<SchemaArticle[]> {
  if (!schemas.length) return [];
  const { text } = await generateText({
    model: modeleIA(),
    maxOutputTokens: 4000,
    instructions:
      langue === "en"
        ? "Translate every text value of this JSON into natural US English for a business audience. Keep the exact same structure and keys, and keep the values of type, icone and ton unchanged. Keep texts as short as the originals. Answer with the JSON array only."
        : "Traduce al español de España todos los textos de este JSON, de forma natural, para un público profesional, tratando al lector de « usted ». Conserva exactamente la misma estructura y las mismas claves, sin cambiar los valores de type, icone y ton. Textos tan cortos como los originales. Responde solo con el array JSON.",
    prompt: JSON.stringify(schemas),
  });
  const traduits = lireJson<unknown[]>(text).map(schemaValide);
  // Un schéma mal traduit garde la version française plutôt que de disparaître
  return schemas.map((s, i) => traduits[i] ?? s);
}

export async function promptImageIA(article: { titre: string; extrait: string; contenu: string }): Promise<string> {
  const { text } = await generateText({
    model: modeleIA(),
    maxOutputTokens: 3000,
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

// Longueur d'un texte pour X : chaque lien compte pour 23 caractères, un émoji pour 2
export function longueurX(texte: string) {
  const sansLiens = texte.replace(/https?:\/\/\S+/g, "x".repeat(23));
  return [...sansLiens].reduce((n, c) => n + ((c.codePointAt(0) ?? 0) > 0x2fff ? 2 : 1), 0);
}

// Coupe un texte trop long à la fin de la dernière phrase complète qui tient dans la limite
function couperPhrase(texte: string, max: number) {
  if (longueurX(texte) <= max) return texte;
  const phrases = texte.match(/[^.!?…]+[.!?…]+[»"]?\s*/g) ?? [texte];
  let r = "";
  for (const ph of phrases) {
    if (longueurX(r + ph) > max) break;
    r += ph;
  }
  return (r || [...texte].slice(0, max - 1).join("") + "…").trim();
}

// Post X : titre de l'article, ligne vide, accroche, ligne vide, lien (280 caractères au plus, le lien compte 23)
export async function postXIA(article: { titre: string; extrait: string; contenu: string }, url: string): Promise<string> {
  const max = 280 - longueurX(`${article.titre}\n\n\n\n${url}`);
  const min = Math.max(60, Math.floor(max * 0.85));
  let corps = "";
  for (let essai = 0; essai < 2; essai++) {
    const { text, finishReason } = await generateText({
      model: modeleIA(),
      maxOutputTokens: 3000,
      instructions:
        "Tu écris l'accroche des posts X (Twitter) qui annoncent les articles du blog d'un studio de création de sites et d'applications. Le studio parle en « nous ». Réponds uniquement par l'accroche, sans le titre de l'article, sans lien, sans guillemets autour du texte.",
      prompt: `Article :
Titre : ${article.titre}
Résumé : ${article.extrait}
Début du texte : ${article.contenu.slice(0, 1500)}

Contraintes :
- Entre ${min} et ${max} caractères, espaces et ponctuation compris${essai ? ` (ta proposition précédente en faisait ${longueurX(corps)} : respecte strictement cette fourchette)` : ""}.
- Le titre est affiché juste au-dessus : ne le répète pas. Donne envie de lire : une question ou un constat, puis ce que l'article apporte concrètement.
- Phrases complètes, guillemets « » toujours ouverts et fermés.
- Un seul émoji au plus, en toute fin (par exemple 👇). Pas de hashtag.
- Aucun tarif, aucun appel à nous contacter.`,
    });
    corps = text.trim().replace(/^"([\s\S]*)"$/, "$1").trim();
    if (!corps) console.error("[post-x] accroche vide", finishReason);
    const n = longueurX(corps);
    if (n <= max && n >= min * 0.9) break;
  }
  // Accroche vide malgré deux essais : le résumé de l'article prend sa place
  if (!corps) corps = article.extrait;
  return `${article.titre}\n\n${couperPhrase(corps, max)}\n\n${url}`;
}
