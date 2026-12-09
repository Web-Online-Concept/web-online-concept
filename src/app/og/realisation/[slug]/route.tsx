import { ImageResponse } from "next/og";
import sharp from "sharp";
import { CONTENU_FR, REALISATIONS } from "@/lib/contenu";
import { CONTENU_EN } from "@/lib/contenu-en";
import { CONTENU_ES } from "@/lib/contenu-es";
import { estLangue } from "@/lib/i18n/chemins";
import { LOGO_SOMBRE_PNG, SORA_REGULAR, SORA_SEMIBOLD } from "@/lib/pdf/ressources";

// Image de partage d'une réalisation (1200 × 630, PNG) : nom, type de projet et capture du site.
// Utilisée par les réseaux sociaux et les messageries quand on partage la fiche (/og/realisation/memoday?l=en).

const NUIT = "#0A1A2F";

export async function GET(requete: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const demande = new URL(requete.url).searchParams.get("l");
  const l = estLangue(demande) ? demande : "fr";
  const r = { fr: CONTENU_FR, en: CONTENU_EN, es: CONTENU_ES }[l].REALISATIONS.find((x) => x.slug === slug) ?? REALISATIONS.find((x) => x.slug === slug);
  if (!r) return new Response("Introuvable", { status: 404 });

  // Capture principale (WebP dans public/) convertie en PNG, seul format d'image accepté par le rendu
  const visuel = r.visuels?.find((v) => v.format === "ordinateur");
  let capture: string | null = null;
  if (visuel) {
    try {
      const reponse = await fetch(new URL(visuel.src, requete.url));
      if (reponse.ok) {
        const png = await sharp(Buffer.from(await reponse.arrayBuffer())).resize({ width: 1120 }).png().toBuffer();
        capture = `data:image/png;base64,${png.toString("base64")}`;
      }
    } catch (e) {
      console.error("[og:realisation]", e);
    }
  }

  const image = new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", background: NUIT, position: "relative", overflow: "hidden", fontFamily: "Sora" }}>
        <div
          style={{
            position: "absolute",
            right: -220,
            top: -260,
            width: 760,
            height: 760,
            borderRadius: 9999,
            background: r.teinte,
            opacity: 0.28,
            filter: "blur(90px)",
          }}
        />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 520, padding: "64px 0 64px 72px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- rendu d'image, pas de page */}
          <img src={`data:image/png;base64,${LOGO_SOMBRE_PNG}`} width={216} height={45} alt="" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 60, fontWeight: 600, color: "#FFFFFF", lineHeight: 1.08, letterSpacing: -1.5 }}>{r.nom}</div>
            <div style={{ marginTop: 22, fontSize: 27, color: "#B8C6D6", lineHeight: 1.35 }}>{r.type}</div>
          </div>
          <div style={{ display: "flex", fontSize: 22, color: "#7FA3C7" }}>web-online-concept.com</div>
        </div>
        {capture && (
          <div
            style={{
              position: "absolute",
              left: 600,
              top: 92,
              width: 700,
              height: 446,
              display: "flex",
              flexDirection: "column",
              borderRadius: 22,
              overflow: "hidden",
              background: "#FFFFFF",
              boxShadow: "0 40px 90px rgba(0,0,0,0.45)",
              border: "1px solid rgba(255,255,255,0.18)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 9, height: 34, paddingLeft: 18, background: "#E9EEF4" }}>
              {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
                <div key={c} style={{ width: 12, height: 12, borderRadius: 9999, background: c }} />
              ))}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendu d'image, pas de page */}
            <img src={capture} width={700} height={394} style={{ objectFit: "cover", objectPosition: "top left" }} alt="" />
          </div>
        )}
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Sora", data: Buffer.from(SORA_REGULAR, "base64"), weight: 400, style: "normal" },
        { name: "Sora", data: Buffer.from(SORA_SEMIBOLD, "base64"), weight: 600, style: "normal" },
      ],
    },
  );
  const corps = await image.arrayBuffer();
  return new Response(corps, {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" },
  });
}
