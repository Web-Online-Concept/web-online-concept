// Tête de robot animée du hero (vitrine de l'accueil), dessinée en SVG aux couleurs de la marque :
// elle flotte, cligne des yeux, regarde de côté, parle (égaliseur) et son antenne pulse.
// À placer dans un <svg> ; cx, cy : centre de la tête. Fixe si l'on limite les animations (animations.css).

export default function TeteRobot({ cx, cy, taille = 1 }: { cx: number; cy: number; taille?: number }) {
  return (
    <g transform={`translate(${cx} ${cy}) scale(${taille})`} aria-hidden="true">
      <defs>
        <radialGradient id="robot-halo">
          <stop offset="0" stopColor="#1F5EFF" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="#00B4D8" stopOpacity="0.14" />
          <stop offset="1" stopColor="#00B4D8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="robot-coque" x1="0" y1="-40" x2="0" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2A4A78" />
          <stop offset="0.45" stopColor="#16305A" />
          <stop offset="1" stopColor="#0C1C36" />
        </linearGradient>
        <linearGradient id="robot-bord" x1="-44" y1="-40" x2="44" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7CCBFF" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#00B4D8" stopOpacity="0.35" />
          <stop offset="1" stopColor="#2BD47D" stopOpacity="0.8" />
        </linearGradient>
        <linearGradient id="robot-visiere" x1="0" y1="-18" x2="0" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#030A16" />
          <stop offset="1" stopColor="#0A1F3D" />
        </linearGradient>
        <linearGradient id="robot-oeil" x1="0" y1="-8" x2="0" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#B6F3FF" />
          <stop offset="0.5" stopColor="#00B4D8" />
          <stop offset="1" stopColor="#2BD47D" />
        </linearGradient>
        <filter id="robot-lueur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.6" result="flou" />
          <feMerge>
            <feMergeNode in="flou" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle r="70" fill="url(#robot-halo)" />

      <g className="robot-flotte">
        {/* Antenne */}
        <line x1="0" y1="-38" x2="0" y2="-54" stroke="#3B5A85" strokeWidth="3" strokeLinecap="round" />
        <circle cx="0" cy="-58" r="9" fill="#2BD47D" opacity="0.25" className="robot-onde" />
        <circle cx="0" cy="-58" r="4.5" fill="#2BD47D" filter="url(#robot-lueur)" className="robot-antenne" />

        {/* Oreilles */}
        {[-1, 1].map((c) => (
          <g key={c} transform={`translate(${c * 47} 2)`}>
            <rect x="-6" y="-15" width="12" height="30" rx="6" fill="#10233F" stroke="url(#robot-bord)" strokeWidth="1.2" />
            <circle r="3" fill="#00B4D8" filter="url(#robot-lueur)" className="robot-voyant" style={{ animationDelay: c < 0 ? "0s" : "0.9s" }} />
          </g>
        ))}

        {/* Tête */}
        <rect x="-42" y="-38" width="84" height="78" rx="24" fill="url(#robot-coque)" stroke="url(#robot-bord)" strokeWidth="1.6" />
        <path d="M -30 -30 Q 0 -40 30 -30" fill="none" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="2" strokeLinecap="round" />

        {/* Visière */}
        <rect x="-33" y="-20" width="66" height="36" rx="14" fill="url(#robot-visiere)" stroke="#00B4D8" strokeOpacity="0.35" strokeWidth="1" />
        <rect x="-33" y="-20" width="66" height="36" rx="14" fill="none" stroke="#7CCBFF" strokeOpacity="0.12" strokeWidth="5" className="robot-balayage" />

        {/* Yeux : regard qui se déplace, clignements */}
        <g className="robot-regard">
          {[-14, 14].map((x) => (
            <g key={x} transform={`translate(${x} -3)`}>
              <rect x="-7.5" y="-7" width="15" height="14" rx="7" fill="url(#robot-oeil)" filter="url(#robot-lueur)" className="robot-paupiere" />
            </g>
          ))}
        </g>

        {/* Bouche : égaliseur, comme une voix */}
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
  );
}
