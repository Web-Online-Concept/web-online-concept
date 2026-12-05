import { Suspense } from "react";
import Assistant from "@/components/admin/Assistant";
import { Chargement, TitrePage } from "@/components/admin/ui";
import { exigerAdmin } from "@/lib/admin/acces";

export const metadata = { title: "Assistant" };
// Une demande peut enchaîner plusieurs consultations : jusqu'à une minute ou deux
export const maxDuration = 300;

async function Contenu() {
  await exigerAdmin();
  return (
    <>
      <TitrePage
        titre="Assistant"
        description="Écrivez ou dictez : je consulte vos données et je prépare devis, factures, articles et e-mails. Rien n'est enregistré sans votre confirmation, et tout est créé en brouillon."
      />
      <Assistant />
    </>
  );
}

export default function PageAssistant() {
  return (
    <Suspense fallback={<Chargement />}>
      <Contenu />
    </Suspense>
  );
}
