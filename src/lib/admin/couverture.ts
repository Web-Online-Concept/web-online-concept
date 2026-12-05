import "server-only";
import sharp from "sharp";

// Couverture d'article : recadrée au centre au format 16:9, 1600 x 900, convertie en WebP (léger et net)
export async function optimiserCouverture(fichier: File): Promise<Buffer> {
  const entree = Buffer.from(await fichier.arrayBuffer());
  return sharp(entree)
    .rotate()
    .resize(1600, 900, { fit: "cover", position: "centre", withoutEnlargement: false })
    .webp({ quality: 86, effort: 5 })
    .toBuffer();
}
