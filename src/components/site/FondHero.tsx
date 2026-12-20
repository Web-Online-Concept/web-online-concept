"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

// Fond plein écran du hero de l'accueil : images d'espace qui changent avec chaque site de la vitrine
// (événement « hero:diapo » envoyé par Vitrine), en fondu, avec un lent zoom et un glissement (un sens sur deux).
// Un voile bleu nuit garde le titre lisible à gauche et sur téléphone. Rien ne bouge si l'on limite les animations.

const IMAGES = ["/hero/espace-1.webp", "/hero/espace-2.webp", "/hero/espace-3.webp", "/hero/espace-4.webp"];

export default function FondHero() {
  const [i, setI] = useState(0);
  const [vus, setVus] = useState(1);

  useEffect(() => {
    const changer = (e: Event) => {
      const k = (e as CustomEvent<number>).detail;
      setI(((k % IMAGES.length) + IMAGES.length) % IMAGES.length);
      setVus((v) => v + 1);
    };
    window.addEventListener("hero:diapo", changer);
    return () => window.removeEventListener("hero:diapo", changer);
  }, []);

  const n = IMAGES.length;
  const montees = vus === 1 ? [i, (i + 1) % n] : [...new Set([(i - 1 + n) % n, i, (i + 1) % n])];

  return (
    <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      {montees.map((k) => (
        <div
          key={IMAGES[k]}
          className={`absolute inset-0 transition-opacity duration-[1400ms] ease-out motion-reduce:transition-none ${k === i ? "opacity-100" : "opacity-0"}`}
        >
          <Image
            src={IMAGES[k]}
            alt=""
            fill
            sizes="100vw"
            priority={vus === 1 && k === i}
            className={`fond-hero object-cover object-[72%_center] lg:object-center ${k === i ? "fond-hero-actif" : ""} ${k % 2 ? "fond-hero-inverse" : ""}`}
          />
        </div>
      ))}
      {/* Voile : plus dense à gauche (titre) et sur téléphone, presque nul à droite (planètes) */}
      <div className="absolute inset-0 bg-[rgba(10,26,47,0.52)] lg:bg-[linear-gradient(90deg,rgba(10,26,47,0.8)_0%,rgba(10,26,47,0.5)_32%,rgba(10,26,47,0.1)_62%,rgba(10,26,47,0)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-[linear-gradient(0deg,rgba(10,26,47,0.9),transparent)]" />
    </div>
  );
}
