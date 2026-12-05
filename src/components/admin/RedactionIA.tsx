"use client";

import { useActionState, useRef, useState } from "react";
import { proposerSujets, redigerAvecIA, type EtatRedaction, type EtatSujets } from "@/app/(interne)/admin/(espace)/blog/actions";
import { Etincelle, Icone } from "@/components/admin/Icones";
import { Alerte, Carte, Champ, classeBouton, classeBoutonSecondaire, classeChamp } from "@/components/admin/ui";

const initialSujets: EtatSujets = { statut: "initial" };
const initialRedaction: EtatRedaction = { statut: "initial" };

// Rédaction assistée : l'IA propose des sujets, puis rédige l'article choisi (brouillon + traductions)
export default function RedactionIA() {
  const [sujets, proposer, enCoursSujets] = useActionState(proposerSujets, initialSujets);
  const [redaction, rediger, enCoursRedaction] = useActionState(redigerAvecIA, initialRedaction);
  const [sujet, setSujet] = useState("");
  const [notes, setNotes] = useState("");
  const formulaire = useRef<HTMLDivElement>(null);

  const choisir = (titre: string, angle: string) => {
    setSujet(titre);
    setNotes((n) => (n.trim() ? n : `Angle : ${angle}`));
    formulaire.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Idées de sujets */}
      <Carte>
        <form action={proposer} className="flex flex-col gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Icone nom="idee" className="h-5 w-5 text-bleu" />
              Idées de sujets
            </h2>
            <p className="mt-1 text-[15px] leading-relaxed text-[#4A6178]">
              L&apos;IA propose six sujets adaptés à vos lecteurs, différents des articles déjà publiés. Choisissez-en un pour le faire rédiger.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Champ libelle="Piste (facultatif)" htmlFor="piste" className="flex-1">
              <input id="piste" name="piste" placeholder="Par exemple : applications mobiles, facturation, artisans…" className={classeChamp} />
            </Champ>
            <button type="submit" disabled={enCoursSujets} className={`${classeBoutonSecondaire} shrink-0`}>
              <Etincelle className="h-4 w-4 text-bleu" />
              {enCoursSujets ? "Recherche d'idées…" : sujets.idees ? "Autres idées" : "Proposer des sujets"}
            </button>
          </div>
        </form>
        {sujets.statut === "erreur" && (
          <div className="mt-4">
            <Alerte ton="erreur">{sujets.message}</Alerte>
          </div>
        )}
        {sujets.idees && sujets.idees.length > 0 && (
          <ul className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2" aria-live="polite">
            {sujets.idees.map((i) => (
              <li key={`${sujets.jeton}-${i.titre}`} className="flex flex-col gap-2 rounded-2xl border border-[#E3E9F0] bg-ciel/60 p-4">
                {i.categorie && <span className="self-start rounded-full bg-[#E8EFFF] px-2.5 py-0.5 text-xs font-medium text-[#1638A8]">{i.categorie}</span>}
                <p className="text-[16px] font-semibold leading-snug text-nuit">{i.titre}</p>
                {i.angle && <p className="text-sm leading-relaxed text-[#2C4558]">{i.angle}</p>}
                {i.interet && <p className="text-sm leading-relaxed text-[#4A6178]">{i.interet}</p>}
                <button type="button" onClick={() => choisir(i.titre, i.angle)} className="mt-1 inline-flex items-center gap-1.5 self-start text-sm font-medium text-bleu hover:text-[#1638A8]">
                  <Icone nom="coche" className="h-4 w-4" />
                  Choisir ce sujet
                </button>
              </li>
            ))}
          </ul>
        )}
      </Carte>

      {/* Rédaction */}
      <div ref={formulaire} className="scroll-mt-6">
        <Carte>
          <form action={rediger} className="flex flex-col gap-5">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Icone nom="blog" className="h-5 w-5 text-bleu" />
                Rédiger l&apos;article
              </h2>
              <p className="mt-1 text-[15px] leading-relaxed text-[#4A6178]">
                L&apos;IA écrit l&apos;article dans le style du site, l&apos;enregistre en brouillon et prépare ses versions anglaise et espagnole. Rien n&apos;est publié : vous
                relisez, ajoutez la couverture, puis publiez.
              </p>
            </div>
            <Champ libelle="Sujet" htmlFor="sujet">
              <input id="sujet" name="sujet" required value={sujet} onChange={(e) => setSujet(e.target.value)} className={classeChamp} placeholder="Par exemple : Site vitrine ou application, comment choisir ?" />
            </Champ>
            <Champ
              libelle="Notes (facultatif)"
              htmlFor="notes"
              aide="Points à aborder, faits, exemples de vos projets. L'IA n'invente ni chiffre ni cas client : elle s'appuie sur ces notes et sur ce qu'elle sait du studio."
            >
              <textarea id="notes" name="notes" rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} className={classeChamp} />
            </Champ>
            {redaction.statut === "erreur" && <Alerte ton="erreur">{redaction.message}</Alerte>}
            {enCoursRedaction && <Alerte>Rédaction et traductions en cours : comptez une à deux minutes. Ne fermez pas la page.</Alerte>}
            <button type="submit" disabled={enCoursRedaction} className={`${classeBouton} self-start`}>
              <Etincelle className="h-4 w-4" />
              {enCoursRedaction ? "Rédaction en cours…" : "Rédiger l'article"}
            </button>
          </form>
        </Carte>
      </div>
    </div>
  );
}
