import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { archiverFacture } from "@/lib/admin/documents";

export type ResultatCorrection =
  | { erreur: string; sur?: string }
  | { nouvelle: string; numeroAvoir: string; origine: string; avertissement?: string };

// Corriger une facture émise, qui ne se modifie plus :
// 1. un avoir sur la totalité est émis et archivé ;
// 2. une nouvelle facture est préparée en brouillon (mêmes client, objet, notes, lignes) ;
// 3. les acomptes et paiements reçus passent sur la nouvelle facture : rien n'est remboursé, rien n'est compté deux fois.
// L'avoir est donc soldé (statut « payée ») et l'ancienne facture annulée.
export async function corrigerFactureEmise(sb: SupabaseClient, id: string, archiver = archiverFacture): Promise<ResultatCorrection> {
  const { data: f } = await sb.from("factures").select("*").eq("id", id).single();
  if (!f || f.type !== "facture" || !["emise", "payee"].includes(f.statut)) {
    return { erreur: "Seule une facture émise peut être corrigée ainsi." };
  }
  const { count: avoirs } = await sb.from("factures").select("id", { count: "exact", head: true }).eq("facture_origine_id", id);
  if (avoirs) return { erreur: "Cette facture a déjà un avoir : corrigez-la avec « Établir un avoir »." };

  const { data: lignes } = await sb.from("facture_lignes").select("*").eq("facture_id", id).order("position");
  const copie = (facture: string, signe: 1 | -1) =>
    (lignes ?? []).map((l) => ({
      facture_id: facture,
      position: l.position,
      designation: l.designation,
      description: l.description,
      quantite: l.quantite,
      unite: l.unite,
      prix_unitaire: signe * Number(l.prix_unitaire),
      taux_tva: l.taux_tva,
    }));

  // 1. Avoir sur la totalité, émis puis archivé
  const { data: av, error: e1 } = await sb
    .from("factures")
    .insert({ type: "avoir", client_id: f.client_id, facture_origine_id: id, objet: `Avoir sur facture ${f.numero}` })
    .select("id")
    .single();
  if (e1 || !av) return { erreur: e1?.message ?? "Création de l'avoir impossible" };
  const { error: e2 } = await sb.from("facture_lignes").insert(copie(av.id, -1));
  const emission = e2 ? null : await sb.rpc("emettre_facture", { p_id: av.id });
  if (e2 || !emission || emission.error) {
    await sb.from("factures").delete().eq("id", av.id).eq("statut", "brouillon");
    return { erreur: (e2 ?? emission?.error)?.message ?? "Émission de l'avoir impossible" };
  }
  const numeroAvoir = String(emission.data ?? "");
  await sb.from("factures").update({ statut: "payee" }).eq("id", av.id);
  let avertissement: string | undefined;
  try {
    await archiver(sb, av.id);
  } catch (e) {
    avertissement = `Avoir émis, mais son PDF n'a pas été archivé : ${e instanceof Error ? e.message : String(e)}`;
  }

  // 2. Nouvelle facture en brouillon
  const { data: nf, error: e3 } = await sb
    .from("factures")
    .insert({ type: "facture", client_id: f.client_id, objet: f.objet, notes: f.notes, devis_id: f.devis_id })
    .select("id")
    .single();
  if (e3 || !nf) {
    return {
      erreur: `Avoir ${numeroAvoir} émis, mais la nouvelle facture n'a pas pu être préparée : créez-la depuis « Nouvelle facture ».`,
      sur: av.id,
    };
  }
  if (lignes?.length) await sb.from("facture_lignes").insert(copie(nf.id, 1));

  // 3. Paiements reportés, ancienne facture annulée, devis relié à la nouvelle facture
  await sb.from("encaissements").update({ facture_id: nf.id }).eq("facture_id", id);
  await sb.from("factures").update({ statut: "annulee", montant_encaisse: 0 }).eq("id", id);
  if (f.devis_id) await sb.from("devis").update({ facture_id: nf.id }).eq("id", f.devis_id);

  return { nouvelle: nf.id, numeroAvoir, origine: String(f.numero ?? ""), avertissement };
}
