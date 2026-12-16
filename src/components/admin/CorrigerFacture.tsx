"use client";

import { useEffect, useState } from "react";
import { classeBouton, classeBoutonSecondaire } from "@/components/admin/ui";

// Corriger une facture émise : avoir total émis tout de suite + nouvelle facture en brouillon (acompte reporté)
export default function CorrigerFacture({
  action,
  id,
  numero,
  acompte,
}: {
  action: (formData: FormData) => Promise<void>;
  id: string;
  numero: string;
  acompte: string | null;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (!ouvert) return;
    const fermer = (e: KeyboardEvent) => e.key === "Escape" && !envoi && setOuvert(false);
    window.addEventListener("keydown", fermer);
    return () => window.removeEventListener("keydown", fermer);
  }, [ouvert, envoi]);

  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} className={classeBoutonSecondaire}>
        Corriger la facture
      </button>
      {ouvert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1A2F]/55 p-4" role="dialog" aria-modal="true" aria-labelledby="corriger-titre">
          <form
            action={action}
            onSubmit={() => setEnvoi(true)}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-[0_24px_60px_rgba(10,26,47,0.25)]"
          >
            <input type="hidden" name="id" value={id} />
            <h2 id="corriger-titre" className="text-xl font-semibold text-nuit">
              Corriger la facture {numero}
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4A6178]">
              Une facture émise ne se modifie plus. Pour la corriger :
            </p>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[15px] leading-relaxed text-[#2C4558]">
              <li>un avoir est émis tout de suite et annule la facture <span className="whitespace-nowrap">{numero}</span> : vous l&apos;enverrez au client avec la nouvelle facture ;</li>
              <li>une nouvelle facture est préparée en brouillon, avec les mêmes lignes, à modifier avant de l&apos;émettre{acompte ? " ;" : "."}</li>
              {acompte && <li>l&apos;acompte déjà reçu ({acompte}) passe sur la nouvelle facture, sans être compté deux fois.</li>}
            </ul>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setOuvert(false)} disabled={envoi} className={classeBoutonSecondaire}>
                Annuler
              </button>
              <button type="submit" disabled={envoi} className={classeBouton}>
                {envoi ? "Préparation…" : "Émettre l'avoir et refaire la facture"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
