"use client";

import { useActionState, useState } from "react";
import { proposerPostX, proposerPromptImage, type EtatTexteIA } from "@/app/(interne)/admin/(espace)/blog/actions";
import { Etincelle, Icone } from "@/components/admin/Icones";
import { Alerte, classeBoutonSecondaire } from "@/components/admin/ui";

const initial: EtatTexteIA = { statut: "initial" };

// Longueur d'un post X : chaque lien compte pour 23 caractères, un émoji pour 2
function longueurX(texte: string) {
  const sansLiens = texte.replace(/https?:\/\/\S+/g, "x".repeat(23));
  return [...sansLiens].reduce((n, c) => n + ((c.codePointAt(0) ?? 0) > 0x2fff ? 2 : 1), 0);
}

export function Copier({ texte }: { texte: string }) {
  const [copie, setCopie] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texte);
          setCopie(true);
          setTimeout(() => setCopie(false), 2500);
        } catch {
          window.prompt("Copiez ce texte :", texte);
        }
      }}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-bleu hover:text-[#1638A8]"
      aria-live="polite"
    >
      <Icone nom={copie ? "coche" : "copier"} className="h-4 w-4" />
      {copie ? "Copié" : "Copier"}
    </button>
  );
}

function Outil({
  titre,
  description,
  bouton,
  action,
  articleId,
  compteur,
}: {
  titre: string;
  description: string;
  bouton: string;
  action: (e: EtatTexteIA, f: FormData) => Promise<EtatTexteIA>;
  articleId: string;
  compteur?: boolean;
}) {
  const [etat, lancer, enCours] = useActionState(action, initial);
  const n = etat.texte ? longueurX(etat.texte) : 0;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[#E3E9F0] p-4">
      <div>
        <p className="font-semibold text-nuit">{titre}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-[#4A6178]">{description}</p>
      </div>
      <form action={lancer}>
        <input type="hidden" name="article_id" value={articleId} />
        <button type="submit" disabled={enCours} className={classeBoutonSecondaire}>
          <Etincelle className="h-4 w-4 text-bleu" />
          {enCours ? "Préparation…" : etat.texte ? "Proposer une autre version" : bouton}
        </button>
      </form>
      {etat.statut === "erreur" && <Alerte ton="erreur">{etat.message}</Alerte>}
      {etat.texte && (
        <div className="rounded-xl bg-ciel p-4">
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-nuit">{etat.texte}</p>
          <div className="mt-3 flex items-center gap-4">
            <Copier texte={etat.texte} />
            {compteur && <span className={`text-sm ${n > 280 ? "font-medium text-[#B42318]" : "text-[#4A6178]"}`}>{n} / 280 caractères</span>}
          </div>
        </div>
      )}
    </div>
  );
}

// Outils de l'article : prompt pour générer la couverture avec une autre IA, post X prêt à copier
export default function OutilsArticle({ articleId, publie }: { articleId: string; publie: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Outil
        titre="Couverture"
        description="Un prompt détaillé à coller dans ChatGPT ou une autre IA d'images. Déposez ensuite l'image dans le formulaire : elle est recadrée et optimisée automatiquement."
        bouton="Proposer un prompt d'image"
        action={proposerPromptImage}
        articleId={articleId}
      />
      <Outil
        titre="Post X"
        description={publie ? "Un post prêt à copier, avec le lien de l'article." : "Un post prêt à copier, avec le lien de l'article. Publiez l'article avant de partager le post."}
        bouton="Proposer un post X"
        action={proposerPostX}
        articleId={articleId}
        compteur
      />
    </div>
  );
}
