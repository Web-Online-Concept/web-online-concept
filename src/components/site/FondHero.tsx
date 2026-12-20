"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useState } from "react";

// Calque animé (lumières, impulsions, étoiles filantes), chargé à part pour ne pas alourdir la page
const VieFond = dynamic(() => import("./VieFond"), { ssr: false });

// Fond plein écran du hero de l'accueil : images d'espace qui changent avec chaque site de la vitrine
// (événement « hero:diapo » envoyé par Vitrine), en fondu, avec un lent zoom et un glissement (un sens sur deux).
// Un calque animé donne vie à l'image affichée. Le cadre a les proportions de l'image et la couvre
// (comme object-cover), pour que le calque reste calé dessus pendant le zoom.
// Un voile bleu nuit garde le titre lisible à gauche et sur téléphone. Rien ne bouge si l'on limite les animations.

const IMAGES = ["/hero/espace-1.webp", "/hero/espace-2.webp", "/hero/espace-3.webp", "/hero/espace-4.webp"];

export default function FondHero() {
  const [{ i, ancien }, setEtat] = useState({ i: 0, ancien: -1 });
  const [vus, setVus] = useState(1);

  useEffect(() => {
    const changer = (e: Event) => {
      const k = (e as CustomEvent<number>).detail;
      setEtat((e) => ({ i: ((k % IMAGES.length) + IMAGES.length) % IMAGES.length, ancien: e.i }));
      setVus((v) => v + 1);
    };
    window.addEventListener("hero:diapo", changer);
    return () => window.removeEventListener("hero:diapo", changer);
  }, []);

  const n = IMAGES.length;
  const montees = vus === 1 ? [i, (i + 1) % n] : [...new Set([(i - 1 + n) % n, i, (i + 1) % n])];

  return (
    <div className="absolute inset-0 -z-10 overflow-hidden [container-type:size]" aria-hidden="true">
      {montees.map((k) => (
        <div
          key={IMAGES[k]}
          className={`absolute inset-0 transition-opacity duration-[1400ms] ease-out motion-reduce:transition-none ${k === i ? "opacity-100" : "opacity-0"}`}
        >
          <div className="absolute top-1/2 left-[72%] h-[max(100cqh,56.28cqw)] w-[max(100cqw,177.68cqh)] -translate-x-[72%] -translate-y-1/2 lg:left-1/2 lg:-translate-x-1/2">
            <div className={`fond-hero absolute inset-0 ${k === i ? "fond-hero-actif" : ""} ${k % 2 ? "fond-hero-inverse" : ""}`}>
              <Image
                src={IMAGES[k]}
                alt=""
                fill
                sizes="(orientation: portrait) 180vh, 100vw"
                priority={vus === 1 && k === i}
                className="object-cover"
              />
              {(k === i || k === ancien) && <VieFond image={k} actif={k === i} />}
            </div>
          </div>
        </div>
      ))}
      {/* Voile : plus dense à gauche (titre) et sur téléphone, presque nul à droite (planètes) */}
      <div className="absolute inset-0 bg-[rgba(10,26,47,0.52)] lg:bg-[linear-gradient(90deg,rgba(10,26,47,0.8)_0%,rgba(10,26,47,0.5)_32%,rgba(10,26,47,0.1)_62%,rgba(10,26,47,0)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-[linear-gradient(0deg,rgba(10,26,47,0.9),transparent)]" />
    </div>
  );
}
