import "server-only";

// Statistiques de fréquentation du site public, lues dans Vercel Web Analytics (API « web-analytics »).
// Variables : VERCEL_ANALYTICS_TOKEN (jeton d'accès Vercel, à créer par Florent, jamais dans le code),
// VERCEL_PROJECT_ID (fourni par Vercel à chaque déploiement, ou à renseigner) et VERCEL_TEAM_ID (équipe Web Online Concept par défaut).
// Seules les visites de la production sont comptées (comportement par défaut de l'API).

// VERCEL_API_URL : seulement pour les essais en local avec une fausse API
const API = `${process.env.VERCEL_API_URL || "https://api.vercel.com"}/v1/query/web-analytics/visits`;
const EQUIPE = "team_wk5BiYqkUC4piHD3pm2htno4";

export type Ligne = { cle: string; visiteurs: number; pages: number };
export type Jour = { jour: string; visiteurs: number; pages: number };

export type Statistiques =
  | { etat: "non-configure"; manque: string[] }
  | { etat: "erreur"; message: string }
  | {
      etat: "ok";
      jours: number;
      depuis: string;
      jusqua: string;
      visiteurs: number;
      pages: number;
      parJour: Jour[];
      pagesVues: Ligne[];
      provenances: Ligne[];
      pays: Ligne[];
      appareils: Ligne[];
      langues: Ligne[];
    };

type Reponse = { data?: unknown; error?: { message?: string; code?: string } };

const iso = (d: Date) => d.toISOString().slice(0, 10);

async function interroger(chemin: "count" | "aggregate", params: Record<string, string>, jeton: string): Promise<unknown> {
  const url = new URL(`${API}/${chemin}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const r = await fetch(url, { headers: { Authorization: `Bearer ${jeton}` }, cache: "no-store" });
  const corps = (await r.json().catch(() => ({}))) as Reponse;
  if (!r.ok) {
    const detail = corps.error?.message ?? `HTTP ${r.status}`;
    if (r.status === 401 || r.status === 403) throw new Error(`Vercel refuse le jeton d'accès (${detail}). Vérifiez qu'il est valable et qu'il donne accès à l'équipe Web Online Concept.`);
    if (r.status === 404) throw new Error(`Vercel ne trouve pas les statistiques de ce projet (${detail}). Web Analytics est-il activé, et le site redéployé depuis ?`);
    throw new Error(`Vercel a répondu par une erreur (${detail}).`);
  }
  return corps.data;
}

const nombre = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function lignes(data: unknown, dimension: string): Ligne[] {
  if (!Array.isArray(data)) return [];
  return data.map((d: Record<string, unknown>) => ({
    cle: String(d[dimension] ?? ""),
    visiteurs: nombre(d.visitors),
    pages: nombre(d.pageviews),
  }));
}

// Langue de la page vue, d'après son adresse : /en et /es, le français à la racine
function parLangue(pages: Ligne[]): Ligne[] {
  const total = new Map<string, Ligne>([
    ["fr", { cle: "fr", visiteurs: 0, pages: 0 }],
    ["en", { cle: "en", visiteurs: 0, pages: 0 }],
    ["es", { cle: "es", visiteurs: 0, pages: 0 }],
  ]);
  for (const p of pages) {
    if (!p.cle.startsWith("/")) continue; // groupe « Others » de l'API : langue inconnue
    const l = /^\/(en|es)(\/|$)/.exec(p.cle)?.[1] ?? "fr";
    const t = total.get(l)!;
    t.visiteurs += p.visiteurs;
    t.pages += p.pages;
  }
  return [...total.values()].filter((l) => l.pages > 0).sort((a, b) => b.pages - a.pages);
}

export async function statistiques(jours: number): Promise<Statistiques> {
  const jeton = process.env.VERCEL_ANALYTICS_TOKEN;
  const projet = process.env.VERCEL_ANALYTICS_PROJECT_ID || process.env.VERCEL_PROJECT_ID;
  const equipe = process.env.VERCEL_TEAM_ID || EQUIPE;
  const manque = [!jeton && "VERCEL_ANALYTICS_TOKEN", !projet && "VERCEL_PROJECT_ID"].filter(Boolean) as string[];
  if (manque.length) return { etat: "non-configure", manque };

  const fin = new Date();
  const debut = new Date(fin.getTime() - (jours - 1) * 86_400_000);
  const base = { projectId: projet!, teamId: equipe, since: iso(debut), until: iso(fin) };

  try {
    const [total, quotidien, pages, provenances, pays, appareils] = await Promise.all([
      interroger("count", base, jeton!),
      interroger("aggregate", { ...base, by: "day" }, jeton!),
      interroger("aggregate", { ...base, by: "requestPath", limit: "100" }, jeton!),
      interroger("aggregate", { ...base, by: "referrerHostname", limit: "8" }, jeton!),
      interroger("aggregate", { ...base, by: "country", limit: "8" }, jeton!),
      interroger("aggregate", { ...base, by: "deviceType", limit: "5" }, jeton!),
    ]);

    // Une ligne par jour de la période, même sans visite
    const vus = new Map<string, Jour>();
    if (Array.isArray(quotidien)) {
      for (const d of quotidien as Record<string, unknown>[]) {
        const jour = String(d.timestamp ?? "").slice(0, 10);
        if (jour) vus.set(jour, { jour, visiteurs: nombre(d.visitors), pages: nombre(d.pageviews) });
      }
    }
    const parJour: Jour[] = [];
    for (let i = 0; i < jours; i++) {
      const jour = iso(new Date(debut.getTime() + i * 86_400_000));
      parJour.push(vus.get(jour) ?? { jour, visiteurs: 0, pages: 0 });
    }

    const t = (total ?? {}) as Record<string, unknown>;
    const toutesPages = lignes(pages, "requestPath");
    return {
      etat: "ok",
      jours,
      depuis: base.since,
      jusqua: base.until,
      visiteurs: nombre(t.visitors),
      pages: nombre(t.pageviews),
      parJour,
      pagesVues: toutesPages.slice(0, 10),
      provenances: lignes(provenances, "referrerHostname"),
      pays: lignes(pays, "country"),
      appareils: lignes(appareils, "deviceType"),
      langues: parLangue(toutesPages),
    };
  } catch (e) {
    return { etat: "erreur", message: e instanceof Error ? e.message : String(e) };
  }
}
