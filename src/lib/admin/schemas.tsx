import "server-only";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { SORA_REGULAR, SORA_SEMIBOLD } from "@/lib/pdf/ressources";

// Schémas illustrés des articles du blog, dessinés par le site aux couleurs de la marque (comme ceux du premier
// article) : l'IA fournit le type et les textes, le rendu est toujours le même. Sortie : WebP 1600 px de large.

export const ICONES = [
  "utilisateurs", "graphique", "lieu", "coche", "document", "tendance", "recherche", "base", "personne", "globe",
  "mobile", "code", "etincelle", "horloge", "bouclier", "message", "langues", "image", "robot", "outils",
] as const;
export type NomIconeSchema = (typeof ICONES)[number];

type Element = { titre: string; texte?: string; icone?: NomIconeSchema };
export type Schema =
  | { type: "parcours"; titre: string; sousTitre?: string; entrees: Element[]; centre: { titre: string; texte?: string }; sorties: Element[] }
  | { type: "cartes"; titre: string; sousTitre?: string; cartes: (Element & { etiquettes?: string[]; statut?: { texte: string; ton?: "vert" | "bleu" } })[] }
  | { type: "etapes"; titre: string; sousTitre?: string; etapes: { titre: string; texte?: string }[] }
  | { type: "comparaison"; titre: string; sousTitre?: string; colonnes: { titre: string; points: string[] }[] };

export type SchemaArticle = Schema & { alt: string };

const NUIT = "#0A1A2F";
const GRIS = "#4A6178";
const L = 1600;

const TRACES: Record<NomIconeSchema, string> = {
  utilisateurs: "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.6a3.5 3.5 0 0 1 0 6.8",
  graphique: "M4 20h16M7 16v-5M12 16V7M17 16v-8",
  lieu: "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  coche: "M5 12.5l4.5 4.5L19 7.5",
  document: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6",
  tendance: "M3 17l6-6 4 4 8-8M15 7h6v6",
  recherche: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  base: "M12 8c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3zM4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  personne: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.4 3.8 5.4 3.8 9s-1.3 6.6-3.8 9c-2.5-2.4-3.8-5.4-3.8-9S9.5 5.4 12 3z",
  mobile: "M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2zM11 18h2",
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16",
  etincelle: "M12 3l2.1 6.1L20 11l-5.9 1.9L12 19l-2.1-6.1L4 11l5.9-1.9z",
  horloge: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2",
  bouclier: "M12 21s7.5-3.5 7.5-9.5V5.5L12 3 4.5 5.5v6C4.5 17.5 12 21 12 21zM9 12l2 2 4-4",
  message: "M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z",
  langues: "M4 6h9M8.5 4v2c0 4-2 7-5 8.5M6 10c1.5 2.5 3.5 4 6 4.5M13 21l4-10 4 10M14.5 17.5h5",
  image: "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 16l5-5 4 4 3-3 6 6M15.5 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  robot: "M7 8h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3zM12 4v4M9 14h.01M15 14h.01M9.5 17.5h5",
  outils: "M14.5 6.5a4 4 0 0 0-5.4 5.1L3.5 17.2a1.8 1.8 0 0 0 2.5 2.5l5.6-5.6a4 4 0 0 0 5.1-5.4l-2.5 2.5-2.2-.4-.4-2.2z",
};

function Picto({ nom, couleur, taille = 26 }: { nom?: NomIconeSchema; couleur: string; taille?: number }) {
  const d = TRACES[nom && nom in TRACES ? nom : "etincelle"];
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke={couleur} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

// Estimation du nombre de lignes d'un texte dans une largeur donnée (Sora : ~0,56 em par caractère)
const lignes = (texte: string | undefined, largeur: number, taille: number) =>
  texte ? Math.max(1, Math.ceil((texte.length * taille * 0.56) / largeur)) : 0;

function EnTete({ s, clair }: { s: Schema; clair: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginBottom: 56 }}>
      <div style={{ fontSize: 52, fontWeight: 600, color: clair ? NUIT : "#FFFFFF", letterSpacing: -1, lineHeight: 1.15 }}>{s.titre}</div>
      {s.sousTitre && <div style={{ fontSize: 24, color: clair ? GRIS : "#BFD4EA", marginTop: 14 }}>{s.sousTitre}</div>}
    </div>
  );
}

const fondClair = "radial-gradient(900px 600px at 100% 0%, rgba(0,180,216,0.20), rgba(244,247,251,0) 70%), linear-gradient(180deg, #F7F9FC, #F1F5FA)";
const fondSombre =
  "radial-gradient(1000px 700px at 0% 0%, rgba(31,94,255,0.55), rgba(10,26,47,0) 70%), radial-gradient(900px 600px at 100% 100%, rgba(11,142,158,0.35), rgba(10,26,47,0) 70%), linear-gradient(180deg, #0D2240, #0A1A2F)";

function CarteClaire({ e, large, accent }: { e: Element; large: number; accent?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        width: large,
        padding: "24px 26px",
        borderRadius: 22,
        background: accent ? "linear-gradient(90deg, #1F5EFF, #00B4D8 60%, #2BD47D)" : "#FFFFFF",
        border: accent ? "none" : "1px solid #E3E9F0",
        boxShadow: "0 12px 30px rgba(10,26,47,0.08)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 54,
          height: 54,
          borderRadius: 15,
          background: accent ? "rgba(255,255,255,0.18)" : "#E8EFFF",
          marginRight: 20,
          flexShrink: 0,
        }}
      >
        <Picto nom={e.icone} couleur={accent ? "#FFFFFF" : "#1F5EFF"} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ fontSize: 26, fontWeight: 600, color: accent ? "#FFFFFF" : NUIT, lineHeight: 1.2 }}>{e.titre}</div>
        {e.texte && <div style={{ fontSize: 19, color: accent ? "#E6F4FF" : GRIS, marginTop: 6, lineHeight: 1.35 }}>{e.texte}</div>}
      </div>
    </div>
  );
}

function Fleche({ clair = true }: { clair?: boolean }) {
  return (
    <svg width="56" height="24" viewBox="0 0 56 24" fill="none" stroke={clair ? "#7E9BBD" : "#7CCBFF"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12h46M42 5l8 7-8 7" />
    </svg>
  );
}

function rendu(s: Schema): { jsx: React.ReactElement; hauteur: number } {
  const marge = 90;
  if (s.type === "parcours") {
    const n = Math.max(s.entrees.length, s.sorties.length, 2);
    const largeCarte = 425;
    const hCarte = (e: Element) => 48 + 31 + (e.texte ? 6 + lignes(e.texte, largeCarte - 126, 19) * 26 : 0);
    const hCol = (l: Element[]) => l.reduce((t, e) => t + hCarte(e), 0) + (l.length - 1) * 18;
    const corps = Math.max(hCol(s.entrees), hCol(s.sorties), 300);
    const hauteur = 80 + 70 + (s.sousTitre ? 40 : 0) + 56 + corps + 90;
    return {
      hauteur,
      jsx: (
        <div style={{ display: "flex", flexDirection: "column", width: L, height: hauteur, padding: `80px ${marge}px`, background: fondClair, fontFamily: "Sora" }}>
          <EnTete s={s} clair />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {s.entrees.slice(0, n).map((e, i) => (
                <CarteClaire key={i} e={e} large={largeCarte} />
              ))}
            </div>
            <Fleche />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                width: 426,
                height: Math.min(corps, 360),
                borderRadius: 30,
                background: NUIT,
                padding: 30,
                boxShadow: "0 24px 50px rgba(10,26,47,0.25)",
              }}
            >
              <div style={{ display: "flex", width: 112, height: 112, borderRadius: 56, background: "radial-gradient(circle at 35% 35%, #4F86FF, #1F5EFF 45%, #1638A8)", boxShadow: "0 0 0 14px rgba(31,94,255,0.18), 0 0 60px rgba(0,180,216,0.45)" }} />
              <div style={{ fontSize: 30, fontWeight: 600, color: "#FFFFFF", marginTop: 34, textAlign: "center" }}>{s.centre.titre}</div>
              {s.centre.texte && <div style={{ fontSize: 19, color: "#BFD4EA", marginTop: 12, textAlign: "center", lineHeight: 1.4 }}>{s.centre.texte}</div>}
            </div>
            <Fleche />
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {s.sorties.slice(0, n).map((e, i, t) => (
                <CarteClaire key={i} e={e} large={largeCarte} accent={i === t.length - 1} />
              ))}
            </div>
          </div>
        </div>
      ),
    };
  }

  if (s.type === "cartes") {
    const cartes = s.cartes.slice(0, 4);
    const ecart = 34;
    const large = Math.floor((L - 2 * marge - ecart * (cartes.length - 1)) / cartes.length);
    const hCarte = (c: (typeof cartes)[number]) => {
      const etiq = c.etiquettes?.length ? Math.ceil(c.etiquettes.reduce((t, x) => t + x.length * 11 + 48, 0) / (large - 70)) * 50 + 12 : 0;
      return 34 + 58 + 30 + lignes(c.titre, large - 70, 32) * 40 + (c.texte ? 14 + lignes(c.texte, large - 70, 20) * 29 : 0) + (etiq ? 26 + etiq : 0) + (c.statut ? 30 + 50 : 0) + 36;
    };
    const corps = Math.max(...cartes.map(hCarte));
    const hauteur = 80 + 70 + (s.sousTitre ? 40 : 0) + 56 + corps + 90;
    return {
      hauteur,
      jsx: (
        <div style={{ display: "flex", flexDirection: "column", width: L, height: hauteur, padding: `80px ${marge}px`, background: fondSombre, fontFamily: "Sora" }}>
          <EnTete s={s} clair={false} />
          <div style={{ display: "flex", gap: ecart }}>
            {cartes.map((c, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  width: large,
                  height: corps,
                  padding: "34px 35px",
                  borderRadius: 28,
                  background: "rgba(255,255,255,0.045)",
                  border: "1px solid rgba(124,203,255,0.18)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 58, height: 58, borderRadius: 16, background: "linear-gradient(135deg, #1F5EFF, #00B4D8)" }}>
                  <Picto nom={c.icone} couleur="#FFFFFF" taille={28} />
                </div>
                <div style={{ fontSize: 32, fontWeight: 600, color: "#FFFFFF", marginTop: 30, lineHeight: 1.25 }}>{c.titre}</div>
                {c.texte && <div style={{ fontSize: 20, color: "#BFD4EA", marginTop: 14, lineHeight: 1.45 }}>{c.texte}</div>}
                {c.etiquettes && c.etiquettes.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 26 }}>
                    {c.etiquettes.slice(0, 4).map((x, j) => (
                      <div key={j} style={{ display: "flex", padding: "8px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.05)", fontSize: 18, fontWeight: 600, color: "#FFFFFF" }}>
                        {x}
                      </div>
                    ))}
                  </div>
                )}
                {c.statut && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginTop: 30,
                      padding: "12px 18px",
                      borderRadius: 14,
                      border: `1px solid ${c.statut.ton === "bleu" ? "rgba(124,203,255,0.45)" : "rgba(43,212,125,0.55)"}`,
                      background: c.statut.ton === "bleu" ? "rgba(31,94,255,0.15)" : "rgba(43,212,125,0.12)",
                      fontSize: 20,
                      fontWeight: 600,
                      color: c.statut.ton === "bleu" ? "#B9DDFF" : "#7CF0B4",
                    }}
                  >
                    <div style={{ display: "flex", width: 12, height: 12, borderRadius: 6, background: c.statut.ton === "bleu" ? "#7CCBFF" : "#2BD47D", marginRight: 12 }} />
                    {c.statut.texte}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ),
    };
  }

  if (s.type === "etapes") {
    const etapes = s.etapes.slice(0, 5);
    const ecart = 26;
    const large = Math.floor((L - 2 * marge - ecart * (etapes.length - 1)) / etapes.length);
    const corps = 64 + 26 + Math.max(...etapes.map((e) => lignes(e.titre, large - 56, 26) * 33 + (e.texte ? 10 + lignes(e.texte, large - 56, 19) * 27 : 0))) + 60;
    const hauteur = 80 + 70 + (s.sousTitre ? 40 : 0) + 56 + corps + 90;
    return {
      hauteur,
      jsx: (
        <div style={{ display: "flex", flexDirection: "column", width: L, height: hauteur, padding: `80px ${marge}px`, background: fondClair, fontFamily: "Sora" }}>
          <EnTete s={s} clair />
          <div style={{ display: "flex", gap: ecart }}>
            {etapes.map((e, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  width: large,
                  height: corps,
                  padding: "28px 28px",
                  borderRadius: 24,
                  background: i === etapes.length - 1 ? NUIT : "#FFFFFF",
                  border: i === etapes.length - 1 ? "none" : "1px solid #E3E9F0",
                  boxShadow: "0 12px 30px rgba(10,26,47,0.08)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 64,
                    height: 64,
                    borderRadius: 32,
                    background: "linear-gradient(135deg, #1F5EFF, #00B4D8 60%, #2BD47D)",
                    fontSize: 28,
                    fontWeight: 600,
                    color: "#FFFFFF",
                  }}
                >
                  {String(i + 1)}
                </div>
                <div style={{ fontSize: 26, fontWeight: 600, color: i === etapes.length - 1 ? "#FFFFFF" : NUIT, marginTop: 26, lineHeight: 1.25 }}>{e.titre}</div>
                {e.texte && <div style={{ fontSize: 19, color: i === etapes.length - 1 ? "#BFD4EA" : GRIS, marginTop: 10, lineHeight: 1.4 }}>{e.texte}</div>}
              </div>
            ))}
          </div>
        </div>
      ),
    };
  }

  // Comparaison : deux colonnes, la seconde mise en avant
  const colonnes = s.colonnes.slice(0, 2);
  const large = Math.floor((L - 2 * marge - 40) / 2);
  const hCol = (c: (typeof colonnes)[number]) => 34 + 40 + 24 + c.points.slice(0, 6).reduce((t, p) => t + lignes(p, large - 120, 21) * 30 + 18, 0) + 30;
  const corps = Math.max(...colonnes.map(hCol));
  const hauteur = 80 + 70 + (s.sousTitre ? 40 : 0) + 56 + corps + 90;
  return {
    hauteur,
    jsx: (
      <div style={{ display: "flex", flexDirection: "column", width: L, height: hauteur, padding: `80px ${marge}px`, background: fondClair, fontFamily: "Sora" }}>
        <EnTete s={s} clair />
        <div style={{ display: "flex", gap: 40 }}>
          {colonnes.map((c, i) => {
            const fort = i === 1;
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  width: large,
                  height: corps,
                  padding: "34px 38px",
                  borderRadius: 28,
                  background: fort ? NUIT : "#FFFFFF",
                  border: fort ? "none" : "1px solid #E3E9F0",
                  boxShadow: fort ? "0 24px 50px rgba(10,26,47,0.25)" : "0 12px 30px rgba(10,26,47,0.08)",
                }}
              >
                <div style={{ fontSize: 32, fontWeight: 600, color: fort ? "#FFFFFF" : NUIT }}>{c.titre}</div>
                <div style={{ display: "flex", height: 4, width: 90, borderRadius: 2, marginTop: 20, marginBottom: 8, background: fort ? "linear-gradient(90deg, #1F5EFF, #00B4D8, #2BD47D)" : "#C8D4E3" }} />
                {c.points.slice(0, 6).map((p, j) => (
                  <div key={j} style={{ display: "flex", alignItems: "flex-start", marginTop: 18 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 32,
                        height: 32,
                        borderRadius: 16,
                        background: fort ? "rgba(43,212,125,0.16)" : "#EEF2F7",
                        marginRight: 16,
                        flexShrink: 0,
                      }}
                    >
                      <Picto nom="coche" couleur={fort ? "#2BD47D" : "#7E9BBD"} taille={18} />
                    </div>
                    <div style={{ fontSize: 21, color: fort ? "#E6EEF7" : "#2C4558", lineHeight: 1.4, flex: 1 }}>{p}</div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    ),
  };
}

const polices = () => [
  { name: "Sora", data: Buffer.from(SORA_REGULAR, "base64"), weight: 400 as const, style: "normal" as const },
  { name: "Sora", data: Buffer.from(SORA_SEMIBOLD, "base64"), weight: 600 as const, style: "normal" as const },
];

// Rend un schéma en WebP (1600 px de large)
export async function dessinerSchema(s: Schema): Promise<Buffer> {
  const { jsx, hauteur } = rendu(s);
  const png = Buffer.from(await new ImageResponse(jsx, { width: L, height: Math.round(hauteur), fonts: polices() }).arrayBuffer());
  return sharp(png).webp({ quality: 90, effort: 5 }).toBuffer();
}

// Vérifie et nettoie un schéma proposé par l'IA ; renvoie null s'il est inutilisable
export function schemaValide(x: unknown): SchemaArticle | null {
  const s = x as SchemaArticle;
  if (!s || typeof s !== "object" || !s.titre || !s.alt) return null;
  const el = (e: Element) => e && e.titre && { titre: String(e.titre), texte: e.texte ? String(e.texte) : undefined, icone: ICONES.includes(e.icone as NomIconeSchema) ? e.icone : undefined };
  switch (s.type) {
    case "parcours":
      if (!s.entrees?.length || !s.sorties?.length || !s.centre?.titre) return null;
      return { ...s, entrees: s.entrees.map(el).filter(Boolean).slice(0, 3) as Element[], sorties: s.sorties.map(el).filter(Boolean).slice(0, 3) as Element[] };
    case "cartes":
      if (!s.cartes?.length || s.cartes.length < 2) return null;
      return { ...s, cartes: s.cartes.slice(0, 4).map((c) => ({ ...el(c), etiquettes: Array.isArray(c.etiquettes) ? c.etiquettes.map(String).slice(0, 4) : undefined, statut: c.statut?.texte ? { texte: String(c.statut.texte), ton: c.statut.ton === "bleu" ? "bleu" : "vert" } : undefined })) as never };
    case "etapes":
      if (!s.etapes?.length || s.etapes.length < 3) return null;
      return { ...s, etapes: s.etapes.slice(0, 5).map((e) => ({ titre: String(e.titre), texte: e.texte ? String(e.texte) : undefined })) };
    case "comparaison":
      if (s.colonnes?.length !== 2) return null;
      return { ...s, colonnes: s.colonnes.map((c) => ({ titre: String(c.titre), points: (c.points ?? []).map(String).slice(0, 6) })) };
    default:
      return null;
  }
}
