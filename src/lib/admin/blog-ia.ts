import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redigerArticleIA, traduireSchemas, type ArticleExistant } from "./redaction";
import { dessinerSchema, type SchemaArticle } from "./schemas";
import { relierLiensInternes, slugifier, traduireArticle } from "./traduction";

// Chaîne de rédaction du blog, partagée par la page « Rédiger avec l'IA » et l'assistant de l'admin

export async function articlesExistants(sb: SupabaseClient): Promise<ArticleExistant[]> {
  const { data } = await sb.from("articles").select("titre, slug, extrait").order("cree_le", { ascending: false }).limit(60);
  return (data ?? []) as ArticleExistant[];
}

// Adresse libre : ajoute -2, -3… si elle est déjà prise
export function adresseLibre(base: string, prises: Set<string>) {
  let slug = base || "article";
  for (let i = 2; prises.has(slug); i++) slug = `${base}-${i}`;
  return slug;
}

// Correspondance adresse française -> adresse traduite, pour relier les liens internes d'une traduction
export async function correspondances(sb: SupabaseClient, langue: "en" | "es") {
  const [{ data: fr }, { data: tr }] = await Promise.all([
    sb.from("articles").select("id, slug"),
    sb.from("articles_traductions").select("article_id, slug").eq("langue", langue),
  ]);
  const parId = new Map((tr ?? []).map((t) => [t.article_id as string, t.slug as string]));
  return new Map((fr ?? []).flatMap((a) => (parId.has(a.id) ? [[a.slug as string, parId.get(a.id)!] as [string, string]] : [])));
}

// Remplace les repères [[schema-n]] par les schémas dessinés et envoyés dans le stockage ; repère sans schéma retiré
export async function placerSchemas(sb: SupabaseClient, contenu: string, schemas: SchemaArticle[], articleId: string, langue: "fr" | "en" | "es") {
  let c = contenu;
  for (let i = 0; i < schemas.length; i++) {
    const repere = new RegExp(`^[ \\t]*\\[\\[schema-${i + 1}\\]\\][ \\t]*$`, "m");
    if (!repere.test(c)) continue;
    let ligne = "";
    try {
      const chemin = `blog/schemas/${articleId}-${i + 1}-${langue}.webp`;
      const { error } = await sb.storage
        .from("medias")
        .upload(chemin, await dessinerSchema(schemas[i]), { contentType: "image/webp", cacheControl: "31536000", upsert: true });
      if (error) throw new Error(error.message);
      ligne = `![${schemas[i].alt.replace(/[[\]]/g, "")}](${sb.storage.from("medias").getPublicUrl(chemin).data.publicUrl})`;
    } catch (e) {
      console.error("[schema]", e);
    }
    c = c.replace(repere, ligne);
  }
  return c.replace(/^[ \t]*\[\[schema-\d+\]\][ \t]*$/gm, "").replace(/\n{3,}/g, "\n\n");
}

// Rédige l'article en français avec ses schémas, l'enregistre en brouillon, puis prépare ses traductions anglaise et
// espagnole (textes et schémas), visibles seulement une fois l'article publié
export async function redigerEtEnregistrer(sb: SupabaseClient, sujet: string, notes: string) {
  const id = crypto.randomUUID();
  const existants = await articlesExistants(sb);
  const a = await redigerArticleIA(sujet, notes, existants);
  const { data: slugs } = await sb.from("articles").select("slug");
  const slug = adresseLibre(slugifier(a.slug || a.titre), new Set((slugs ?? []).map((x) => x.slug as string)));

  // Traductions (texte avec repères, puis schémas traduits) préparées pendant le dessin des schémas français
  const traductions = (["en", "es"] as const).map(async (langue) => {
    const [t, schemasT] = await Promise.all([
      traduireArticle({ titre: a.titre, extrait: a.extrait, categorie: a.categorie, contenu: a.contenu }, langue),
      traduireSchemas(a.schemas, langue).catch(() => a.schemas),
    ]);
    const contenu = await placerSchemas(sb, relierLiensInternes(t.contenu, langue, await correspondances(sb, langue)), schemasT, id, langue);
    return { langue, t, contenu };
  });
  // Rejet traité plus bas : évite une alerte de promesse non suivie si l'enregistrement français échoue avant
  traductions.forEach((p) => p.catch(() => undefined));

  const contenuFr = await placerSchemas(sb, a.contenu, a.schemas, id, "fr");
  const { error } = await sb.from("articles").insert({ id, titre: a.titre, slug, extrait: a.extrait, categorie: a.categorie, contenu: contenuFr, publie: false });
  if (error) throw new Error(error.message);

  const resultats = await Promise.allSettled(
    traductions.map(async (p) => {
      const { langue, t, contenu } = await p;
      const { data: pris } = await sb.from("articles_traductions").select("slug").eq("langue", langue);
      const slugT = adresseLibre(slugifier(t.titre), new Set((pris ?? []).map((x) => x.slug as string)));
      const { error: errT } = await sb.from("articles_traductions").upsert(
        { article_id: id, langue, titre: t.titre, slug: slugT, extrait: t.extrait, categorie: t.categorie, contenu, modifie_le: new Date().toISOString() },
        { onConflict: "article_id,langue" },
      );
      if (errT) throw new Error(errT.message);
    }),
  );
  resultats.forEach((r) => r.status === "rejected" && console.error("[redaction:traduction]", r.reason));
  return { id, titre: a.titre, traductionsOk: resultats.every((r) => r.status === "fulfilled") };
}
