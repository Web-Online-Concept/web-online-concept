"use server";

import type { ModelMessage } from "ai";
import { updateTag } from "next/cache";
import { exigerAdmin } from "@/lib/admin/acces";
import {
  schemaArticle,
  schemaClient,
  schemaDevis,
  schemaEncaissement,
  schemaFacture,
  schemaModifBrouillon,
  schemaModifClient,
  tourAssistant,
  type Bloc,
  type Proposition,
} from "@/lib/admin/assistant";
import { redigerEtEnregistrer } from "@/lib/admin/blog-ia";
import { causeErreur } from "@/lib/admin/ia";

export type ReponseAssistant =
  | { statut: "ok"; texte: string; propositions: Proposition[]; blocs: Bloc[]; historique: ModelMessage[] }
  | { statut: "erreur"; message: string };

// Un message de Florent : l'assistant consulte les données et peut préparer des propositions
export async function envoyerAssistant(historique: ModelMessage[], demande: string, anciennes: Proposition[]): Promise<ReponseAssistant> {
  const sb = await exigerAdmin();
  const texte = demande.trim().slice(0, 4000);
  if (!texte) return { statut: "erreur", message: "Écrivez ou dictez votre demande." };
  try {
    // Fil limité aux 60 derniers messages pour garder des réponses rapides et peu coûteuses
    const fil = historique.slice(-60);
    const r = await tourAssistant(sb, fil, texte, anciennes);
    return { statut: "ok", ...r };
  } catch (e) {
    console.error("[assistant]", e);
    return { statut: "erreur", message: `L'assistant n'a pas pu répondre. Réessayez dans un instant. Cause : ${causeErreur(e)}` };
  }
}

export type ResultatConfirmation = { statut: "ok"; id: string; lien: string; libelle: string } | { statut: "erreur"; message: string };

const vide = (v: string | undefined) => (v && v.trim() !== "" ? v.trim() : null);

// Exécute une proposition confirmée par Florent (données revalidées ici : rien n'est cru sur parole)
export async function confirmerProposition(p: Proposition, clientsCrees: Record<string, string>): Promise<ResultatConfirmation> {
  const sb = await exigerAdmin();
  try {
    if (p.genre === "client") {
      const d = schemaClient.parse(p.donnees);
      const { data, error } = await sb
        .from("clients")
        .insert({
          type: d.type,
          nom: d.nom.trim(),
          siren: vide(d.siren),
          siret: vide(d.siret),
          tva_intra: vide(d.tva_intra),
          adresse: vide(d.adresse),
          code_postal: vide(d.code_postal),
          ville: vide(d.ville),
          pays: vide(d.pays) ?? "France",
          contact_nom: vide(d.contact_nom),
          email: vide(d.email),
          telephone: vide(d.telephone),
          notes: vide(d.notes),
        })
        .select("id")
        .single();
      if (error || !data) throw new Error(error?.message ?? "Création impossible");
      return { statut: "ok", id: data.id, lien: `/admin/clients/${data.id}`, libelle: "Client créé" };
    }

    if (p.genre === "devis" || p.genre === "facture") {
      const d = p.genre === "devis" ? schemaDevis.parse(p.donnees) : schemaFacture.parse(p.donnees);
      const clientId = d.client_id ?? (d.proposition_client ? clientsCrees[d.proposition_client] : undefined);
      if (!clientId) return { statut: "erreur", message: `Confirmez d'abord la création du client (proposition ${d.proposition_client}).` };
      const lignes = d.lignes.map((l, i) => ({
        position: i,
        designation: l.designation.trim(),
        description: vide(l.description),
        quantite: Math.round(l.quantite * 1000) / 1000,
        unite: vide(l.unite),
        prix_unitaire: Math.round(l.prix_unitaire * 100) / 100,
      }));

      if (p.genre === "devis") {
        const dv = d as typeof d & { date_validite?: string };
        const { data, error } = await sb
          .from("devis")
          .insert({ client_id: clientId, objet: d.objet.trim(), date_validite: dv.date_validite ?? null, notes: vide(d.notes) })
          .select("id")
          .single();
        if (error || !data) throw new Error(error?.message ?? "Création impossible");
        const { error: errL } = await sb.from("devis_lignes").insert(lignes.map((l) => ({ ...l, devis_id: data.id })));
        if (errL) throw new Error(errL.message);
        return { statut: "ok", id: data.id, lien: `/admin/devis/${data.id}`, libelle: "Devis créé en brouillon" };
      }

      const df = d as typeof d & { date_echeance?: string; devis_id?: string };
      const { data, error } = await sb
        .from("factures")
        .insert({ type: "facture", client_id: clientId, objet: d.objet.trim(), date_echeance: df.date_echeance ?? null, notes: vide(d.notes), devis_id: df.devis_id ?? null })
        .select("id")
        .single();
      if (error || !data) throw new Error(error?.message ?? "Création impossible");
      const { error: errL } = await sb.from("facture_lignes").insert(lignes.map((l) => ({ ...l, facture_id: data.id })));
      if (errL) throw new Error(errL.message);
      // Devis d'origine relié à sa facture, comme le bouton « Transformer en facture »
      if (df.devis_id) await sb.from("devis").update({ facture_id: data.id }).eq("id", df.devis_id).is("facture_id", null);
      return { statut: "ok", id: data.id, lien: `/admin/factures/${data.id}`, libelle: "Facture créée en brouillon" };
    }

    if (p.genre === "encaissement") {
      const d = schemaEncaissement.parse(p.donnees);
      const { data: f } = await sb.from("factures").select("statut").eq("id", d.facture_id).maybeSingle();
      if (!f || f.statut === "brouillon") return { statut: "erreur", message: "Cette facture n'est pas émise : enregistrez le paiement après son émission." };
      const { data, error } = await sb
        .from("encaissements")
        .insert({ facture_id: d.facture_id, date_encaissement: d.date_encaissement, montant: Math.round(d.montant * 100) / 100, mode: d.mode, notes: vide(d.notes) })
        .select("id")
        .single();
      if (error || !data) throw new Error(error?.message ?? "Enregistrement impossible");
      return { statut: "ok", id: data.id, lien: `/admin/factures/${d.facture_id}`, libelle: "Paiement enregistré" };
    }
    if (p.genre === "article") {
      const d = schemaArticle.parse(p.donnees);
      const r = await redigerEtEnregistrer(sb, d.sujet.trim(), d.notes?.trim() ?? "");
      updateTag("articles");
      return {
        statut: "ok",
        id: r.id,
        lien: `/admin/blog/${r.id}?redige=${r.traductionsOk ? "1" : "partiel"}`,
        libelle: r.traductionsOk ? "Article rédigé en brouillon" : "Article rédigé en brouillon, traductions à refaire",
      };
    }

    if (p.genre === "modif_client") {
      const d = schemaModifClient.parse(p.donnees);
      const maj: Record<string, string | null> = {};
      for (const [k, v] of Object.entries(d.changements)) maj[k] = typeof v === "string" ? vide(v) : null;
      if ("nom" in maj && !maj.nom) return { statut: "erreur", message: "Le nom du client ne peut pas être vide." };
      if ("type" in maj && !maj.type) delete maj.type;
      if ("pays" in maj && !maj.pays) maj.pays = "France";
      const { error } = await sb.from("clients").update(maj).eq("id", d.client_id);
      if (error) throw new Error(error.message);
      return { statut: "ok", id: d.client_id, lien: `/admin/clients/${d.client_id}`, libelle: "Fiche client mise à jour" };
    }

    if (p.genre === "modif_brouillon") {
      const d = schemaModifBrouillon.parse(p.donnees);
      const table = d.type === "facture" ? "factures" : "devis";
      const { data: doc } = await sb.from(table).select("statut").eq("id", d.id).maybeSingle();
      if (!doc) return { statut: "erreur", message: "Document introuvable." };
      if (doc.statut !== "brouillon") return { statut: "erreur", message: "Ce document a été émis entre-temps : il ne se modifie plus." };
      const champs: Record<string, string | null> = {};
      if (d.objet) champs.objet = d.objet.trim();
      if (d.date) champs[d.type === "facture" ? "date_echeance" : "date_validite"] = d.date;
      if (d.notes !== undefined) champs.notes = vide(d.notes);
      if (Object.keys(champs).length) {
        const { error } = await sb.from(table).update(champs).eq("id", d.id).eq("statut", "brouillon");
        if (error) throw new Error(error.message);
      }
      if (d.lignes) {
        const tl = d.type === "facture" ? "facture_lignes" : "devis_lignes";
        const cle = d.type === "facture" ? "facture_id" : "devis_id";
        const { error: errS } = await sb.from(tl).delete().eq(cle, d.id);
        if (errS) throw new Error(errS.message);
        const { error: errL } = await sb.from(tl).insert(
          d.lignes.map((l, i) => ({
            [cle]: d.id,
            position: i,
            designation: l.designation.trim(),
            description: vide(l.description),
            quantite: Math.round(l.quantite * 1000) / 1000,
            unite: vide(l.unite),
            prix_unitaire: Math.round(l.prix_unitaire * 100) / 100,
          })),
        );
        if (errL) throw new Error(errL.message);
      }
      return { statut: "ok", id: d.id, lien: `/admin/${table}/${d.id}`, libelle: `${d.type === "facture" ? "Facture" : "Devis"} en brouillon mis à jour` };
    }

    return { statut: "erreur", message: "Proposition inconnue." };
  } catch (e) {
    console.error("[assistant:confirmation]", e);
    return { statut: "erreur", message: `L'enregistrement a échoué. Cause : ${causeErreur(e)}` };
  }
}
