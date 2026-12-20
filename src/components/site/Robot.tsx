// Petit robot du hero, assis sur le téléphone de la vitrine : grosse tête animée (clignements,
// regard, voix, antenne) sur un tout petit corps, logo Web Online Concept sur l'écran de poitrine,
// jambes qui se balancent et coucou de la main de temps en temps. Fixe si l'on limite les animations.
// Repère : x = 0 au milieu du téléphone, y = 0 sur son bord supérieur (là où le robot est assis).
// Chaque partie qui bouge est dessinée avec son pivot (cou, genou, épaule) à l'origine de son repère.

const BRAS = "M 0 0 L -1 10 L 0 20";

function Bras() {
  return (
    <>
      <path d={BRAS} stroke="#10233F" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d={BRAS} stroke="url(#rb-metal)" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="-1" cy="10" r="2.6" fill="#1E3A64" stroke="url(#rb-bord)" strokeWidth="0.6" />
      <circle cx="0" cy="22" r="3.8" fill="#16305A" stroke="url(#rb-bord)" strokeWidth="0.8" />
    </>
  );
}

export default function Robot({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-70 -128 140 152" className={className} aria-hidden="true" focusable="false" fill="none">
      <defs>
        <radialGradient id="rb-halo">
          <stop offset="0" stopColor="#1F5EFF" stopOpacity="0.42" />
          <stop offset="0.6" stopColor="#00B4D8" stopOpacity="0.1" />
          <stop offset="1" stopColor="#00B4D8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rb-coque" x1="0" y1="-40" x2="0" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2A4A78" />
          <stop offset="0.45" stopColor="#16305A" />
          <stop offset="1" stopColor="#0C1C36" />
        </linearGradient>
        <linearGradient id="rb-corps" x1="0" y1="-34" x2="0" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2E5185" />
          <stop offset="0.5" stopColor="#18345F" />
          <stop offset="1" stopColor="#0C1C36" />
        </linearGradient>
        <linearGradient id="rb-metal" x1="-6" y1="0" x2="6" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1A355E" />
          <stop offset="0.45" stopColor="#3A5F92" />
          <stop offset="1" stopColor="#132848" />
        </linearGradient>
        <linearGradient id="rb-bord" x1="-44" y1="-40" x2="44" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7CCBFF" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#00B4D8" stopOpacity="0.35" />
          <stop offset="1" stopColor="#2BD47D" stopOpacity="0.8" />
        </linearGradient>
        <linearGradient id="rb-visiere" x1="0" y1="-18" x2="0" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#030A16" />
          <stop offset="1" stopColor="#0A1F3D" />
        </linearGradient>
        <linearGradient id="rb-oeil" x1="0" y1="-8" x2="0" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#B6F3FF" />
          <stop offset="0.5" stopColor="#00B4D8" />
          <stop offset="1" stopColor="#2BD47D" />
        </linearGradient>
        <filter id="rb-lueur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.4" result="flou" />
          <feMerge>
            <feMergeNode in="flou" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <ellipse cx="0" cy="-58" rx="62" ry="70" fill="url(#rb-halo)" />

      {/* Petites jambes qui pendent devant le téléphone et se balancent (pivot au genou) */}
      {[-7, 7].map((x, k) => (
        <g key={x} transform={`translate(${x} 1)`}>
          <g className="robot-jambe" style={{ animationDelay: k ? "-1.5s" : "0s" }}>
            <rect x="-3.5" y="0" width="7" height="13" rx="3.5" fill="url(#rb-metal)" stroke="url(#rb-bord)" strokeWidth="0.6" />
            <circle r="4.2" fill="#1E3A64" stroke="url(#rb-bord)" strokeWidth="0.6" />
            <path d="M -5.5 19 Q -6 11.5 0 11.5 Q 6 11.5 5.5 19 Z" fill="#10233F" stroke="url(#rb-bord)" strokeWidth="0.6" />
            <rect x="-5.5" y="17.6" width="11" height="2.6" rx="1.3" fill="#00B4D8" opacity="0.85" />
          </g>
        </g>
      ))}

      {/* Bassin posé sur le bord du téléphone */}
      <ellipse cx="0" cy="2.4" rx="16" ry="2.2" fill="#020812" opacity="0.45" />
      <rect x="-13" y="-10" width="26" height="12" rx="5" fill="url(#rb-coque)" stroke="url(#rb-bord)" strokeWidth="0.7" />

      {/* Petit buste avec le logo sur l'écran de poitrine */}
      <rect x="-15" y="-34" width="30" height="26" rx="8" fill="url(#rb-corps)" stroke="url(#rb-bord)" strokeWidth="0.9" />
      <rect x="-11" y="-30.5" width="22" height="16.5" rx="4" fill="#06111F" stroke="#00B4D8" strokeOpacity="0.55" strokeWidth="0.7" />
      <image href="/logo/symbole-couleur-fond-sombre.svg" x="-9.5" y="-29" width="19" height="13.4" preserveAspectRatio="xMidYMid meet" />

      {/* Bras gauche : la main posée à côté de lui */}
      <g transform="translate(-15.5 -29) rotate(14)">
        <Bras />
      </g>
      <circle cx="-15.5" cy="-29" r="4.2" fill="#1E3A64" stroke="url(#rb-bord)" strokeWidth="0.7" />

      {/* Cou et tête, qui penche doucement (pivot au cou) */}
      <rect x="-5" y="-39" width="10" height="7" rx="2.5" fill="#10233F" />
      <g transform="translate(0 -36)">
        <g className="robot-tete">
          <g transform="translate(0 -32) scale(0.8)">
            <line x1="0" y1="-38" x2="0" y2="-54" stroke="#3B5A85" strokeWidth="3" strokeLinecap="round" />
            <circle cx="0" cy="-58" r="9" fill="#2BD47D" opacity="0.25" className="robot-onde" />
            <circle cx="0" cy="-58" r="4.5" fill="#2BD47D" filter="url(#rb-lueur)" className="robot-antenne" />
            {[-1, 1].map((c) => (
              <g key={c} transform={`translate(${c * 47} 2)`}>
                <rect x="-6" y="-15" width="12" height="30" rx="6" fill="#10233F" stroke="url(#rb-bord)" strokeWidth="1.2" />
                <circle r="3" fill="#00B4D8" filter="url(#rb-lueur)" className="robot-voyant" style={{ animationDelay: c < 0 ? "0s" : "0.9s" }} />
              </g>
            ))}
            <rect x="-42" y="-38" width="84" height="78" rx="24" fill="url(#rb-coque)" stroke="url(#rb-bord)" strokeWidth="1.6" />
            <path d="M -30 -30 Q 0 -40 30 -30" fill="none" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="2" strokeLinecap="round" />
            <rect x="-33" y="-20" width="66" height="36" rx="14" fill="url(#rb-visiere)" stroke="#00B4D8" strokeOpacity="0.35" strokeWidth="1" />
            <rect x="-33" y="-20" width="66" height="36" rx="14" fill="none" stroke="#7CCBFF" strokeOpacity="0.12" strokeWidth="5" className="robot-balayage" />
            <g className="robot-regard">
              {[-14, 14].map((x) => (
                <g key={x} transform={`translate(${x} -3)`}>
                  <rect x="-7.5" y="-7" width="15" height="14" rx="7" fill="url(#rb-oeil)" filter="url(#rb-lueur)" className="robot-paupiere" />
                </g>
              ))}
            </g>
            <g transform="translate(0 27)">
              {[-12, -6, 0, 6, 12].map((x, k) => (
                <rect
                  key={x}
                  x={x - 1.6}
                  y="-5"
                  width="3.2"
                  height="10"
                  rx="1.6"
                  fill={k === 2 ? "#2BD47D" : "#00B4D8"}
                  className="robot-voix"
                  style={{ animationDelay: `${[0.3, 0.1, 0, 0.2, 0.4][k]}s` }}
                />
              ))}
            </g>
          </g>
        </g>
      </g>

      {/* Bras droit, dessiné par-dessus : il se lève sur le côté pour faire coucou (pivot à l'épaule) */}
      <g transform="translate(15.5 -29)">
        <g className="robot-salut">
          <g transform="scale(-1 1) rotate(14)">
            <Bras />
          </g>
        </g>
      </g>
      <circle cx="15.5" cy="-29" r="4.2" fill="#1E3A64" stroke="url(#rb-bord)" strokeWidth="0.7" />
    </svg>
  );
}
