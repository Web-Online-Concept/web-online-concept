"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { exigerAdmin } from "@/lib/admin/acces";
import { optimiserCouverture } from "@/lib/admin/couverture";
import { causeErreur } from "@/lib/admin/ia";
import { texteOuNull } from "@/lib/admin/lignes";
import { articlesExistants, correspondances, redigerEtEnregistrer } from "@/lib/admin/blog-ia";
import { postXIA, promptImageIA, proposerSujetsIA, type IdeeSujet } from "@/lib/admin/redaction";
import { relierLiensInternes, schemasDansLaLangue, slugifier, traduireArticle, type ChampsArticle } from "@/lib/admin/traduction";
import { URL_SITE } from "@/lib/emails/modeles";

const TYPES_IMAGE: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };

type ClientSb = Awaited<ReturnType<typeof exigerAdmin>>;

// Couverture recadrée en 16:9 et convertie en WebP 1600 x 900 ; fichier d'origine envoyé tel quel si la conversion échoue
async function envoyerCouverture(sb: ClientSb, image: File, slug: string, ext: string) {
  try {
    const webp = await optimiserCouverture(image);
    const chemin = `blog/${slug}-${Date.now()}.webp`;
    const { error } = await sb.storage.from("medias").upload(chemin, webp, { contentType: "image/webp", cacheControl: "31536000" });
    return { chemin, error };
  } catch (e) {
    console.error("[couverture]", e);
    const chemin = `blog/${slug}-${Date.now()}.${ext}`;
    const { error } = await sb.storage.from("medias").upload(chemin, image, { contentType: image.type, cacheControl: "31536000" });
    return { chemin, error };
  }
}

export async function enregistrerArticle(formData: FormData) {
  const sb = await exigerAdmin();
  const id = texteOuNull(formData, "id");
  const base = id ? `/admin/blog/${id}` : "/admin/blog/nouveau";
  const erreur = (m: string) => redirect(`${base}?erreur=${encodeURIComponent(m)}`);

  const titre = String(formData.get("titre") ?? "").trim();
  if (!titre) erreur("Le titre est obligatoire.");
  const slug = slugifier(String(formData.get("slug") ?? "").trim() || titre);
  if (!slug) erreur("L'adresse de l'article est invalide.");
  const publie = formData.get("publie") === "oui";

  const champs: Record<string, unknown> = {
    titre,
    slug,
    extrait: String(formData.get("extrait") ?? "").trim(),
    categorie: String(formData.get("categorie") ?? "").trim() || "IA",
    contenu: String(formData.get("contenu") ?? ""),
    publie,
  };

  const image = formData.get("image");
  if (image instanceof File && image.size > 0) {
    const ext = TYPES_IMAGE[image.type];
    if (!ext) erreur("Image refusée : utilisez un fichier JPG, PNG, WebP ou AVIF.");
    if (image.size > 3.5 * 1024 * 1024) erreur("Image trop lourde : 3,5 Mo au maximum.");
    const { chemin, error } = await envoyerCouverture(sb, image, slug, ext!);
    if (error) erreur(`Envoi de l'image impossible : ${error.message}`);
    champs.image_url = sb.storage.from("medias").getPublicUrl(chemin).data.publicUrl;
  } else if (formData.get("retirer_image") === "oui") {
    champs.image_url = null;
  }

  let articleId = id;
  if (articleId) {
    const { data: avant } = await sb.from("articles").select("publie_le").eq("id", articleId).maybeSingle();
    if (publie && !avant?.publie_le) champs.publie_le = new Date().toISOString();
    const { error } = await sb.from("articles").update(champs).eq("id", articleId);
    if (error) erreur(error.code === "23505" ? "Un autre article utilise déjà cette adresse." : error.message);
  } else {
    if (publie) champs.publie_le = new Date().toISOString();
    const { data, error } = await sb.from("articles").insert(champs).select("id").single();
    if (error || !data) erreur(error?.code === "23505" ? "Un autre article utilise déjà cette adresse." : (error?.message ?? "Création impossible"));
    articleId = data!.id;
  }
  updateTag("articles");
  redirect(`/admin/blog/${articleId}?enregistre=1`);
}

export async function supprimerArticle(formData: FormData) {
  const sb = await exigerAdmin();
  await sb.from("articles").delete().eq("id", String(formData.get("id")));
  updateTag("articles");
  redirect("/admin/blog");
}

// ---------- Traductions (anglais, espagnol) ----------

const LANGUES_TRAD = ["en", "es"] as const;
type LangueTrad = (typeof LANGUES_TRAD)[number];
const langueTrad = (v: FormDataEntryValue | null): LangueTrad | null => (LANGUES_TRAD.includes(v as LangueTrad) ? (v as LangueTrad) : null);

export async function enregistrerTraduction(formData: FormData) {
  const sb = await exigerAdmin();
  const id = String(formData.get("article_id") ?? "");
  const langue = langueTrad(formData.get("langue"));
  const base = `/admin/blog/${id}?langue=${langue ?? "fr"}`;
  const erreur = (m: string) => redirect(`${base}&erreur=${encodeURIComponent(m)}`);
  if (!id || !langue) redirect("/admin/blog");

  const titre = String(formData.get("titre") ?? "").trim();
  if (!titre) erreur("Le titre est obligatoire.");
  const slug = slugifier(String(formData.get("slug") ?? "").trim() || titre);
  if (!slug) erreur("L'adresse de l'article est invalide.");

  const champs: Record<string, unknown> = {
    article_id: id,
    langue,
    titre,
    slug,
    extrait: String(formData.get("extrait") ?? "").trim(),
    categorie: String(formData.get("categorie") ?? "").trim(),
    contenu: String(formData.get("contenu") ?? ""),
    modifie_le: new Date().toISOString(),
  };

  const image = formData.get("image");
  if (image instanceof File && image.size > 0) {
    const ext = TYPES_IMAGE[image.type];
    if (!ext) erreur("Image refusée : utilisez un fichier JPG, PNG, WebP ou AVIF.");
    if (image.size > 3.5 * 1024 * 1024) erreur("Image trop lourde : 3,5 Mo au maximum.");
    const { chemin, error } = await envoyerCouverture(sb, image, slug, ext!);
    if (error) erreur(`Envoi de l'image impossible : ${error.message}`);
    champs.image_url = sb.storage.from("medias").getPublicUrl(chemin).data.publicUrl;
  } else if (formData.get("retirer_image") === "oui") {
    champs.image_url = null;
  }

  const { error } = await sb.from("articles_traductions").upsert(champs, { onConflict: "article_id,langue" });
  if (error) erreur(error.code === "23505" ? "Un autre article utilise déjà cette adresse dans cette langue." : error.message);
  updateTag("articles");
  redirect(`${base}&enregistre=1`);
}

export async function supprimerTraduction(formData: FormData) {
  const sb = await exigerAdmin();
  const id = String(formData.get("article_id") ?? "");
  const langue = langueTrad(formData.get("langue"));
  if (id && langue) await sb.from("articles_traductions").delete().eq("article_id", id).eq("langue", langue);
  updateTag("articles");
  redirect(`/admin/blog/${id}?langue=${langue ?? "fr"}&supprime=1`);
}

export type EtatProposition = { statut: "initial" | "ok" | "erreur"; champs?: ChampsArticle & { slug: string }; message?: string; jeton?: number };

// Propose une traduction de la version française (enregistrée) : rien n'est écrit en base
export async function proposerTraduction(_e: EtatProposition, formData: FormData): Promise<EtatProposition> {
  const sb = await exigerAdmin();
  const id = String(formData.get("article_id") ?? "");
  const langue = langueTrad(formData.get("langue"));
  if (!id || !langue) return { statut: "erreur", message: "Article ou langue inconnus." };
  const { data: a } = await sb.from("articles").select("titre, extrait, categorie, contenu").eq("id", id).maybeSingle();
  if (!a) return { statut: "erreur", message: "Article introuvable." };
  if (!String(a.contenu ?? "").trim()) return { statut: "erreur", message: "La version française est vide : écrivez-la d'abord." };
  try {
    const t = await traduireArticle(
      { titre: a.titre ?? "", extrait: a.extrait ?? "", categorie: a.categorie ?? "", contenu: a.contenu ?? "" },
      langue,
    );
    const contenu = schemasDansLaLangue(relierLiensInternes(t.contenu, langue, await correspondances(sb, langue)), langue);
    return { statut: "ok", champs: { ...t, contenu, slug: slugifier(t.titre) }, jeton: Date.now() };
  } catch (e) {
    console.error("[traduction]", e);
    return {
      statut: "erreur",
      message: `La traduction automatique n'a pas abouti. Réessayez dans un instant, ou traduisez à la main. Cause : ${causeErreur(e)}`,
    };
  }
}

// ---------- Rédaction assistée par l'IA ----------

export type EtatSujets = { statut: "initial" | "ok" | "erreur"; idees?: IdeeSujet[]; message?: string; jeton?: number };

export async function proposerSujets(_e: EtatSujets, formData: FormData): Promise<EtatSujets> {
  const sb = await exigerAdmin();
  try {
    const idees = await proposerSujetsIA(await articlesExistants(sb), String(formData.get("piste") ?? "").trim().slice(0, 300));
    return { statut: "ok", idees, jeton: Date.now() };
  } catch (e) {
    console.error("[sujets]", e);
    return { statut: "erreur", message: `Les idées de sujets n'ont pas pu être proposées. Réessayez dans un instant. Cause : ${causeErreur(e)}` };
  }
}

export type EtatRedaction = { statut: "initial" | "erreur"; message?: string };

// Rédige l'article (schémas et traductions compris), l'enregistre en brouillon, puis ouvre sa page
export async function redigerAvecIA(_e: EtatRedaction, formData: FormData): Promise<EtatRedaction> {
  const sb = await exigerAdmin();
  const sujet = String(formData.get("sujet") ?? "").trim().slice(0, 300);
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 4000);
  if (!sujet) return { statut: "erreur", message: "Indiquez le sujet de l'article." };
  let r: Awaited<ReturnType<typeof redigerEtEnregistrer>>;
  try {
    r = await redigerEtEnregistrer(sb, sujet, notes);
  } catch (e) {
    console.error("[redaction]", e);
    return { statut: "erreur", message: `La rédaction n'a pas abouti. Réessayez dans un instant. Cause : ${causeErreur(e)}` };
  }
  updateTag("articles");
  redirect(`/admin/blog/${r.id}?redige=${r.traductionsOk ? "1" : "partiel"}`);
}

export type EtatTexteIA = { statut: "initial" | "ok" | "erreur"; texte?: string; message?: string; jeton?: number };

async function articlePourOutils(sb: ClientSb, formData: FormData) {
  const { data } = await sb.from("articles").select("titre, slug, extrait, contenu").eq("id", String(formData.get("article_id") ?? "")).maybeSingle();
  return data;
}

export async function proposerPromptImage(_e: EtatTexteIA, formData: FormData): Promise<EtatTexteIA> {
  const sb = await exigerAdmin();
  const a = await articlePourOutils(sb, formData);
  if (!a) return { statut: "erreur", message: "Article introuvable." };
  try {
    const texte = await promptImageIA({ titre: a.titre ?? "", extrait: a.extrait ?? "", contenu: a.contenu ?? "" });
    return { statut: "ok", texte, jeton: Date.now() };
  } catch (e) {
    console.error("[prompt-image]", e);
    return { statut: "erreur", message: `Le prompt n'a pas pu être proposé. Cause : ${causeErreur(e)}` };
  }
}

export async function proposerPostX(_e: EtatTexteIA, formData: FormData): Promise<EtatTexteIA> {
  const sb = await exigerAdmin();
  const a = await articlePourOutils(sb, formData);
  if (!a) return { statut: "erreur", message: "Article introuvable." };
  try {
    const texte = await postXIA({ titre: a.titre ?? "", extrait: a.extrait ?? "", contenu: a.contenu ?? "" }, `${URL_SITE}/blog/${a.slug}`);
    return { statut: "ok", texte, jeton: Date.now() };
  } catch (e) {
    console.error("[post-x]", e);
    return { statut: "erreur", message: `Le post n'a pas pu être proposé. Cause : ${causeErreur(e)}` };
  }
}
