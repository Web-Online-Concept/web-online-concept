// Petit robot du hero, assis sur le téléphone de la vitrine : T-shirt au logo Web Online Concept,
// jambes qui se balancent, salut de la main de temps en temps, et la tête animée
// (clignements, regard, voix, antenne). Fixe si l'on limite les animations (animations.css).
// Repère : x = 0 au milieu du téléphone, y = 0 sur son bord supérieur (là où le robot est assis).

const BRAS = "M 0 0 L -2 17 L 0 33";

export default function Robot({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-84 -142 168 186" className={className} aria-hidden="true" focusable="false" fill="none">
      <defs>
        <radialGradient id="rb-halo">
          <stop offset="0" stopColor="#1F5EFF" stopOpacity="0.4" />
          <stop offset="0.6" stopColor="#00B4D8" stopOpacity="0.1" />
          <stop offset="1" stopColor="#00B4D8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rb-coque" x1="0" y1="-40" x2="0" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2A4A78" />
          <stop offset="0.45" stopColor="#16305A" />
          <stop offset="1" stopColor="#0C1C36" />
        </linearGradient>
        <linearGradient id="rb-metal" x1="-8" y1="0" x2="8" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1A355E" />
          <stop offset="0.45" stopColor="#3A5F92" />
          <stop offset="1" stopColor="#132848" />
        </linearGradient>
        <linearGradient id="rb-bord" x1="-44" y1="-40" x2="44" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7CCBFF" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#00B4D8" stopOpacity="0.35" />
          <stop offset="1" stopColor="#2BD47D" stopOpacity="0.8" />
        </linearGradient>
        <linearGradient id="rb-tshirt" x1="-24" y1="0" x2="24" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#C9D6E6" />
          <stop offset="0.3" stopColor="#F7FAFD" />
          <stop offset="0.7" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#CBD8E8" />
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

      <ellipse cx="0" cy="-62" rx="74" ry="84" fill="url(#rb-halo)" />

      {/* Jambes qui pendent devant le téléphone et se balancent */}
      {[-11, 11].map((x, k) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <g className="robot-jambe" style={{ animationDelay: k ? "-1.7s" : "0s" }}>
            <rect x="-5.5" y="0" width="11" height="24" rx="5" fill="url(#rb-metal)" stroke="url(#rb-bord)" strokeWidth="0.8" />
            <circle cx="0" cy="1" r="6.5" fill="#1E3A64" stroke="url(#rb-bord)" strokeWidth="0.8" />
            <path d="M -8.5 33 Q -9 23 0 22.5 Q 9 23 8.5 33 Z" fill="#10233F" stroke="url(#rb-bord)" strokeWidth="0.8" />
            <rect x="-8.5" y="31" width="17" height="3.5" rx="1.75" fill="#00B4D8" opacity="0.85" />
          </g>
        </g>
      ))}

      {/* Bassin posé sur le bord du téléphone */}
      <ellipse cx="0" cy="2.5" rx="26" ry="3" fill="#020812" opacity="0.45" />
      <rect x="-22" y="-14" width="44" height="17" rx="7" fill="url(#rb-coque)" stroke="url(#rb-bord)" strokeWidth="0.9" />
      <rect x="-22" y="-13" width="44" height="3" rx="1.5" fill="#00B4D8" opacity="0.55" />

      {/* Bras gauche : la main posée sur le téléphone */}
      <g transform="translate(-27 -43) rotate(9)">
        <path d={BRAS} stroke="#10233F" strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d={BRAS} stroke="url(#rb-metal)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="-2" cy="17" r="3.6" fill="#1E3A64" stroke="url(#rb-bord)" strokeWidth="0.7" />
        <circle cx="0" cy="35" r="5" fill="#16305A" stroke="url(#rb-bord)" strokeWidth="0.9" />
      </g>

      {/* Bras droit : il fait coucou de temps en temps */}
      <g transform="translate(27 -43)">
        <g className="robot-salut">
          <g transform="scale(-1 1) rotate(9)">
            <path d={BRAS} stroke="#10233F" strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d={BRAS} stroke="url(#rb-metal)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="-2" cy="17" r="3.6" fill="#1E3A64" stroke="url(#rb-bord)" strokeWidth="0.7" />
            <circle cx="0" cy="35" r="5" fill="#16305A" stroke="url(#rb-bord)" strokeWidth="0.9" />
          </g>
        </g>
      </g>

      {/* T-shirt au logo */}
      <path
        d="M -12 -60 Q 0 -52 12 -60 L 24 -57 L 35 -46 L 28 -38.5 L 23 -43 L 23.5 -12 Q 0 -8.5 -23.5 -12 L -23 -43 L -28 -38.5 L -35 -46 L -24 -57 Z"
        fill="url(#rb-tshirt)"
        stroke="#9FB3CB"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <path d="M -12 -60 Q 0 -52 12 -60" fill="none" stroke="#1F5EFF" strokeWidth="2" strokeLinecap="round" />
      <path d="M 23 -43 L 23 -38 M -23 -43 L -23 -38" stroke="#9FB3CB" strokeWidth="0.7" />
      <image href="/logo/symbole-couleur-fond-clair.svg" x="-14.5" y="-46" width="29" height="20.4" preserveAspectRatio="xMidYMid meet" />

      {/* Tête : elle penche doucement, pivot au cou */}
      <g transform="translate(0 -60)">
        <g className="robot-tete">
          <g transform="translate(0 -28) scale(0.7)">
          <rect x="-7" y="34" width="14" height="10" rx="3" fill="#10233F" />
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
    </svg>
  );
}
