"use client";

import { useEffect, useRef } from "react";
import { FONDS } from "./fondHeroVieDonnees";

// Calque qui donne vie à une image de fond du hero : lumières et étoiles qui scintillent,
// impulsions qui circulent sur le réseau, traînées sur les anneaux, chenillard sur la station,
// soleil qui respire et étoile filante de temps en temps. Dessiné en coordonnées de l'image
// (1672 × 941), donc calé sur elle et entraîné par son zoom. Rien si l'on limite les animations,
// et à l'arrêt quand le hero n'est plus à l'écran ou que l'image n'est plus affichée.

const LARGEUR = 1672;
const COULEURS = ["150,225,255", "255,196,110", "140,255,180", "235,242,255"]; // cyan, or, vert, blanc
const IMAGES_PAR_SECONDE = 30;

type Point = { x: number; y: number; force: number; couleur: number; type: number; phase: number; vitesse: number };
type Trajet = { pos: (u: number) => [number, number]; longueur: number; couleur: number; debut: number; duree: number; fin?: [number, number] };
type Eclair = { x: number; y: number; debut: number };
type Filante = { x: number; y: number; dx: number; dy: number; longueur: number; debut: number; duree: number };

function lueur(couleur: string) {
  const t = 64;
  const c = document.createElement("canvas");
  c.width = c.height = t;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(t / 2, t / 2, 0, t / 2, t / 2, t / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.1, `rgba(${couleur},0.95)`);
  g.addColorStop(0.32, `rgba(${couleur},0.32)`);
  g.addColorStop(1, `rgba(${couleur},0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, t, t);
  return c;
}

function surEllipse(cx: number, cy: number, rx: number, ry: number, rot: number, f: number): [number, number] {
  const r = (rot * Math.PI) / 180;
  const x = rx * Math.cos(f);
  const y = ry * Math.sin(f);
  return [cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)];
}

const hasard = (a: number, b: number) => a + Math.random() * (b - a);

export default function VieFond({ image, actif }: { image: number; actif: boolean }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const actifRef = useRef(actif);
  const relance = useRef<() => void>(() => {});

  useEffect(() => {
    actifRef.current = actif;
    relance.current();
  }, [actif]);

  useEffect(() => {
    const canvas = toile.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const d = FONDS[image];
    const sprites = COULEURS.map(lueur);
    const points: Point[] = [];
    for (let k = 0; k < d.p.length; k += 5) {
      const i = k / 5;
      points.push({
        x: d.p[k],
        y: d.p[k + 1],
        force: d.p[k + 2] / 100,
        couleur: d.p[k + 3],
        type: d.p[k + 4],
        phase: (i * 2.39996) % (Math.PI * 2),
        vitesse: 0.45 + ((i * 0.618034) % 1) * 1.25,
      });
    }
    const noeuds: [number, number][] = [];
    for (let k = 0; k < d.h.length; k += 2) noeuds.push([d.h[k], d.h[k + 1]]);
    const liaisons: [number, number][] = [];
    for (let k = 0; k < d.e.length; k += 2) liaisons.push([d.e[k], d.e[k + 1]]);

    let trajets: Trajet[] = [];
    let eclairs: Eclair[] = [];
    let filante: Filante | null = null;
    let prochaineFilante = performance.now() + hasard(2500, 5000);
    let prochainTrajet = 0;
    let echelle = 1;
    let visible = true;
    let finActif = Infinity;
    let boucle = 0;
    let derniere = 0;

    const dimensionner = () => {
      const l = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!l || !h) return;
      // lueurs douces : la définition de l'écran suffit, sans aller au-delà de 1600 px de large
      const dpr = Math.min(window.devicePixelRatio || 1, 1, 1600 / l);
      canvas.width = Math.round(l * dpr);
      canvas.height = Math.round(h * dpr);
      echelle = canvas.width / LARGEUR;
    };
    dimensionner();
    const ro = new ResizeObserver(dimensionner);
    ro.observe(canvas);

    const nouvelleLiaison = (t: number) => {
      const [i, j] = liaisons[Math.floor(Math.random() * liaisons.length)];
      const [a, b] = Math.random() < 0.5 ? [noeuds[i], noeuds[j]] : [noeuds[j], noeuds[i]];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const l = Math.hypot(dx, dy);
      // courbe tirée vers le haut, comme les arcs dessinés sur l'image
      let nx = -dy / l;
      let ny = dx / l;
      if (ny > 0) [nx, ny] = [-nx, -ny];
      const c: [number, number] = [(a[0] + b[0]) / 2 + nx * l * d.b, (a[1] + b[1]) / 2 + ny * l * d.b];
      trajets.push({
        pos: (u) => {
          const v = 1 - u;
          return [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]];
        },
        longueur: l * 1.05,
        couleur: Math.random() < 0.8 ? 0 : 3,
        debut: t,
        duree: 700 + l * 4.2,
        fin: b,
      });
    };

    const nouvelAnneau = (t: number) => {
      const [cx, cy, rx, ry, rot, f0, f1] = d.a[Math.floor(Math.random() * d.a.length)];
      trajets.push({
        pos: (u) => surEllipse(cx, cy, rx, ry, rot, f0 + (f1 - f0) * u),
        longueur: Math.abs(f1 - f0) * rx * 0.75,
        couleur: Math.random() < 0.7 ? 0 : 2,
        debut: t,
        duree: hasard(2600, 3600),
      });
    };

    const dessinerSprite = (couleur: number, x: number, y: number, r: number, alpha: number) => {
      if (alpha <= 0.01) return;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(sprites[couleur], x - r, y - r, r * 2, r * 2);
    };

    const image_ = (t: number) => {
      const s = t / 1000;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(echelle, 0, 0, echelle, 0, 0);
      ctx.globalCompositeOperation = "lighter";

      // soleils qui respirent, avec deux longs reflets qui tournent doucement
      for (const [x, y, r, c] of d.f) {
        const souffle = 0.5 + 0.5 * Math.sin(s * 0.8);
        dessinerSprite(c, x, y, r * (0.92 + 0.14 * souffle), 0.22 + 0.2 * souffle);
        // un long reflet presque horizontal et un second, plus discret, en biais
        for (const [angle, longueur, force] of [
          [-0.16 + Math.sin(s * 0.15) * 0.05, 3.2, 0.3],
          [1.05 + Math.sin(s * 0.11) * 0.16, 2, 0.14],
        ]) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(angle);
          ctx.scale(1, 0.028);
          dessinerSprite(c, 0, 0, r * (longueur + 0.3 * souffle), force * (0.75 + 0.5 * souffle));
          ctx.restore();
        }
      }

      // scintillements : brefs éclats décalés pour les lumières et les étoiles, pulsation douce des nœuds
      for (const p of points) {
        const onde = Math.sin(s * p.vitesse + p.phase);
        if (p.type === 3) {
          const v = 0.5 + 0.5 * onde;
          dessinerSprite(p.couleur, p.x, p.y, 18 + 11 * v, 0.3 + 0.5 * v * v);
        } else {
          const eclat = Math.pow(Math.max(0, onde), 7);
          if (eclat < 0.02) continue;
          const r = p.type === 0 ? 6 + 5 * p.force : p.type === 2 ? 16 + 12 * p.force : 10 + 8 * p.force;
          dessinerSprite(p.couleur, p.x, p.y, r * (0.7 + 0.5 * eclat), eclat);
        }
      }

      // nouvelles impulsions
      if (t >= prochainTrajet) {
        if (liaisons.length && trajets.length < 6) nouvelleLiaison(t);
        if (d.a.length && d.st === 0 && trajets.length < 3) nouvelAnneau(t);
        prochainTrajet = t + (liaisons.length ? hasard(350, 900) : hasard(900, 1800));
      }

      // impulsions qui filent avec leur traînée
      trajets = trajets.filter((tr) => {
        const u = (t - tr.debut) / tr.duree;
        if (u >= 1) {
          if (tr.fin) eclairs.push({ x: tr.fin[0], y: tr.fin[1], debut: t });
          return false;
        }
        const fondu = Math.min(1, u * 6, (1 - u) * 5);
        const pas = 10 / tr.longueur;
        const n = tr.fin ? 15 : 32;
        for (let j = n; j >= 0; j--) {
          const v = u - j * pas;
          if (v < 0) continue;
          const [x, y] = tr.pos(v);
          const q = 1 - j / n;
          dessinerSprite(tr.couleur, x, y, 4 + 9 * q, fondu * q * q);
        }
        const [x, y] = tr.pos(u);
        dessinerSprite(3, x, y, 11, fondu);
        dessinerSprite(tr.couleur, x, y, 26, fondu * 0.45);
        return true;
      });

      // éclat à l'arrivée d'une impulsion sur un nœud
      eclairs = eclairs.filter((e) => {
        const u = (t - e.debut) / 650;
        if (u >= 1) return false;
        dessinerSprite(0, e.x, e.y, 18 + 34 * u, 1 - u);
        return true;
      });

      // chenillard sur l'anneau de la station : trois lumières qui en font le tour
      if (d.st === 1) {
        for (const [cx, cy, rx, ry, rot] of d.a) {
          for (let k = 0; k < 3; k++) {
            const f = s * 0.55 + (k * Math.PI * 2) / 3;
            for (let j = 8; j >= 0; j--) {
              const [x, y] = surEllipse(cx, cy, rx, ry, rot, f - j * 0.05);
              const q = 1 - j / 8;
              dessinerSprite(0, x, y, 4 + 11 * q, q * q);
            }
          }
        }
      }

      // étoile filante de temps en temps
      if (!filante && t >= prochaineFilante) {
        const [x0, y0, x1, y1] = d.c;
        const angle = Math.PI - hasard(0.18, 0.42);
        filante = { x: hasard(x0, x1), y: hasard(y0, y1), dx: Math.cos(angle), dy: Math.sin(angle), longueur: hasard(170, 260), debut: t, duree: hasard(800, 1100) };
      }
      if (filante) {
        const u = (t - filante.debut) / filante.duree;
        if (u >= 1) {
          filante = null;
          prochaineFilante = t + hasard(5000, 11000);
        } else {
          const parcours = filante.longueur * 2.2;
          const hx = filante.x + filante.dx * parcours * u;
          const hy = filante.y + filante.dy * parcours * u;
          const queue = filante.longueur * Math.min(1, u * 3);
          const a = Math.sin(Math.PI * u);
          const g = ctx.createLinearGradient(hx - filante.dx * queue, hy - filante.dy * queue, hx, hy);
          g.addColorStop(0, "rgba(200,230,255,0)");
          g.addColorStop(1, `rgba(235,245,255,${0.85 * a})`);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = g;
          ctx.lineWidth = 2.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(hx - filante.dx * queue, hy - filante.dy * queue);
          ctx.lineTo(hx, hy);
          ctx.stroke();
          dessinerSprite(3, hx, hy, 6, a);
        }
      }
      ctx.globalAlpha = 1;
    };

    const tourner = (t: number) => {
      boucle = 0;
      const enMarche = visible && document.visibilityState === "visible" && (actifRef.current || t < finActif);
      if (!enMarche) return;
      if (t - derniere >= 1000 / IMAGES_PAR_SECONDE - 2) {
        derniere = t;
        image_(t);
      }
      boucle = requestAnimationFrame(tourner);
    };
    const demarrer = () => {
      if (!actifRef.current) finActif = performance.now() + 1600;
      else finActif = Infinity;
      if (!boucle) boucle = requestAnimationFrame(tourner);
    };
    relance.current = demarrer;

    const io = new IntersectionObserver(([entree]) => {
      visible = entree.isIntersecting;
      if (visible) demarrer();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", demarrer);
    demarrer();

    return () => {
      cancelAnimationFrame(boucle);
      boucle = 0;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", demarrer);
      relance.current = () => {};
    };
  }, [image]);

  return <canvas ref={toile} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}
