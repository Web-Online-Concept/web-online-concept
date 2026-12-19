"use client";

import { useActionState, useState } from "react";
import { demanderLien, verifierCode, type EtatCode, type EtatConnexion } from "./actions";

const initial: EtatConnexion = { statut: "initial" };
const classeChamp =
  "rounded-xl border border-[#D5DEE8] px-4 py-3 text-base outline-none transition-[border-color,box-shadow] focus:border-bleu focus:ring-4 focus:ring-bleu/12";
const classeBouton =
  "rounded-full bg-bleu px-6 py-3 font-medium text-white shadow-[0_10px_24px_-14px_rgba(31,94,255,0.9)] transition-colors hover:bg-[#3A72FF] disabled:opacity-60";

function SaisieCode({ email, recommencer }: { email: string; recommencer: () => void }) {
  const [etat, action, enCours] = useActionState(verifierCode, {} as EtatCode);
  return (
    <form action={action} className="flex flex-col gap-4">
      <div role="status" className="rounded-xl bg-ciel p-4 text-[15px] leading-relaxed">
        Si cette adresse est autorisée, un e-mail vient d&apos;être envoyé. Saisissez le <strong>code</strong> qu&apos;il contient, ou ouvrez son lien
        dans ce même navigateur.
      </div>
      <input type="hidden" name="email" value={email} />
      <label htmlFor="code" className="text-[15px] font-medium">
        Code reçu par e-mail
      </label>
      <input
        id="code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,12}"
        maxLength={12}
        required
        autoFocus
        className={`${classeChamp} text-center text-2xl font-semibold tracking-[0.35em]`}
      />
      {etat.message && (
        <p role="alert" className="text-sm text-[#B42318]">
          {etat.message}
        </p>
      )}
      <button type="submit" disabled={enCours} className={classeBouton}>
        {enCours ? "Vérification…" : "Se connecter"}
      </button>
      <button type="button" onClick={recommencer} className="text-sm font-medium text-[#4A6178] transition-colors hover:text-nuit">
        Recevoir un nouveau code
      </button>
    </form>
  );
}

export default function FormulaireConnexion({ erreurLien }: { erreurLien?: boolean }) {
  const [etat, action, enCours] = useActionState(demanderLien, initial);
  const [essai, setEssai] = useState(0);
  const [vu, setVu] = useState(-1);

  if (etat.statut === "envoye" && vu !== essai) {
    return <SaisieCode email={etat.email ?? ""} recommencer={() => setVu(essai)} />;
  }

  return (
    <form action={action} onSubmit={() => setEssai((n) => n + 1)} className="flex flex-col gap-4">
      {erreurLien && (
        <p role="alert" className="rounded-xl bg-[#FEF3F2] px-4 py-3 text-[15px] text-[#B42318]">
          Ce lien de connexion n&apos;est plus valable. Demandez un nouveau code.
        </p>
      )}
      <label htmlFor="email" className="text-[15px] font-medium">
        Adresse e-mail
      </label>
      <input id="email" name="email" type="email" autoComplete="email" required className={classeChamp} />
      {etat.message && (
        <p role="alert" className="text-sm text-[#B42318]">
          {etat.message}
        </p>
      )}
      <button type="submit" disabled={enCours} className={classeBouton}>
        {enCours ? "Envoi…" : "Recevoir un code de connexion"}
      </button>
    </form>
  );
}
