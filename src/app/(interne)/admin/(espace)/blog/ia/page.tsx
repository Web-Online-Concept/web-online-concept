import { Suspense } from "react";
import RedactionIA from "@/components/admin/RedactionIA";
import { Chargement, TitrePage } from "@/components/admin/ui";
import { exigerAdmin } from "@/lib/admin/acces";

export const metadata = { title: "Rédiger avec l'IA" };
// Rédaction et traductions par l'IA : jusqu'à deux ou trois minutes
export const maxDuration = 300;

async function Contenu() {
  await exigerAdmin();
  return (
    <>
      <TitrePage
        titre="Rédiger avec l'IA"
        retour={{ href: "/admin/blog", libelle: "Blog" }}
        description="Des idées de sujets, puis un article complet en brouillon avec ses traductions. Vous gardez la main : relecture, couverture et publication."
      />
      <RedactionIA />
    </>
  );
}

export default function PageRedactionIA() {
  return (
    <Suspense fallback={<Chargement />}>
      <Contenu />
    </Suspense>
  );
}
