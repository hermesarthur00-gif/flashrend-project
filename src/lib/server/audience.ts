import "server-only";
import { createHash, createHmac } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch|go-http|java\//i;

export const isBot = (ua: string) => !ua || BOTS.test(ua);

export function deviceOf(ua: string) {
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return "tablette";
  if (/mobi|iphone|android/i.test(ua)) return "mobile";
  return "ordinateur";
}

const SOURCES: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)(duckduckgo|qwant|ecosia)\./, "Autres moteurs"],
  [/(^|\.)(facebook|fb|messenger)\.com$|(^|\.)fb\.me$/, "Facebook"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "X"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/(^|\.)linkedin\.com$|lnkd\.in$/, "LinkedIn"],
  [/(^|\.)youtube\.com$|youtu\.be$/, "YouTube"],
  [/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/, "Assistants IA"],
];

/** Provenance lisible à partir du référent (les liens internes comptent comme « Direct »). */
export function sourceOf(referrer: string, ownHost: string) {
  let host = "";
  try {
    host = new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return "Direct";
  }
  if (!host || host === ownHost.replace(/^www\./, "")) return "Direct";
  for (const [re, name] of SOURCES) if (re.test(host)) return name;
  return host.slice(0, 60);
}

/** Jour au fuseau de Paris (les statistiques suivent le calendrier français). */
export function parisDay(d = new Date()) {
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return new Date(`${s}T00:00:00.000Z`);
}

/** Empreinte anonyme du jour : impossible de retrouver l'IP, et elle change chaque jour. */
export function visitorOf(ip: string, ua: string, day: Date) {
  const salt = createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "flashrend").update(day.toISOString().slice(0, 10)).digest();
  return createHash("sha256").update(salt).update(ip).update("|").update(ua).digest("base64url").slice(0, 22);
}

/** Durée de conservation des données d'audience. */
export const AUDIENCE_RETENTION_DAYS = 395; // 13 mois

export async function purgeAudience() {
  const limit = new Date(Date.now() - AUDIENCE_RETENTION_DAYS * 86_400_000);
  const { count } = await db.pageView.deleteMany({ where: { day: { lt: limit } } });
  return count;
}

// ------------------------------------------------------------------ lecture (admin)

export type DayPoint = { day: string; visits: number; views: number; signups: number };
export type Ranked = { label: string; value: number };

const iso = (d: Date) => d.toISOString().slice(0, 10);

export async function getAudience() {
  const today = parisDay();
  const start = new Date(today.getTime() - 364 * 86_400_000);
  const since30 = new Date(today.getTime() - 29 * 86_400_000);

  const [rows, signups, pages, sources, countries, devices] = await Promise.all([
    db.$queryRaw<{ day: Date; visits: bigint; views: bigint }[]>(
      Prisma.sql`SELECT "day", COUNT(DISTINCT "visitor") AS visits, COUNT(*) AS views FROM "PageView" WHERE "day" >= ${start} GROUP BY "day" ORDER BY "day"`,
    ),
    db.$queryRaw<{ day: Date; n: bigint }[]>(
      Prisma.sql`SELECT ("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Paris')::date AS day, COUNT(*) AS n FROM "user" WHERE "role" = 'CLIENT' AND "createdAt" >= ${start} GROUP BY 1`,
    ),
    db.pageView.groupBy({ by: ["path"], where: { day: { gte: since30 } }, _count: { _all: true }, orderBy: { _count: { path: "desc" } }, take: 8 }),
    db.$queryRaw<{ label: string; value: bigint }[]>(
      Prisma.sql`SELECT "source" AS label, COUNT(DISTINCT ("day", "visitor")) AS value FROM "PageView" WHERE "day" >= ${since30} GROUP BY "source" ORDER BY value DESC LIMIT 8`,
    ),
    db.$queryRaw<{ label: string | null; value: bigint }[]>(
      Prisma.sql`SELECT "country" AS label, COUNT(DISTINCT ("day", "visitor")) AS value FROM "PageView" WHERE "day" >= ${since30} GROUP BY "country" ORDER BY value DESC LIMIT 8`,
    ),
    db.$queryRaw<{ label: string; value: bigint }[]>(
      Prisma.sql`SELECT "device" AS label, COUNT(DISTINCT ("day", "visitor")) AS value FROM "PageView" WHERE "day" >= ${since30} GROUP BY "device" ORDER BY value DESC`,
    ),
  ]);

  // Série continue sur 365 jours (jours sans visite = 0).
  const byDay = new Map(rows.map((r) => [iso(r.day), { visits: Number(r.visits), views: Number(r.views) }]));
  const signupsByDay = new Map(signups.map((r) => [iso(r.day), Number(r.n)]));
  const series: DayPoint[] = [];
  for (let i = 0; i < 365; i++) {
    const d = iso(new Date(start.getTime() + i * 86_400_000));
    series.push({ day: d, ...(byDay.get(d) ?? { visits: 0, views: 0 }), signups: signupsByDay.get(d) ?? 0 });
  }

  return {
    series,
    pages: pages.map((p) => ({ label: p.path, value: p._count._all })),
    sources: sources.map((r) => ({ label: r.label, value: Number(r.value) })),
    countries: countries.map((r) => ({ label: r.label ?? "Inconnu", value: Number(r.value) })),
    devices: devices.map((r) => ({ label: r.label, value: Number(r.value) })),
  };
}

/** Résumé pour le tableau de bord : visites et inscriptions sur 1, 7 et 30 jours, avec la période précédente. */
export async function getAudienceSummary() {
  const today = parisDay();
  const start = new Date(today.getTime() - 59 * 86_400_000);
  const rows = await db.$queryRaw<{ day: Date; visits: bigint }[]>(
    Prisma.sql`SELECT "day", COUNT(DISTINCT "visitor") AS visits FROM "PageView" WHERE "day" >= ${start} GROUP BY "day"`,
  );
  const ago = (d: Date) => Math.round((today.getTime() - d.getTime()) / 86_400_000);
  const between = (from: number, to: number) => rows.filter((r) => ago(r.day) >= from && ago(r.day) < to).reduce((s, r) => s + Number(r.visits), 0);
  return {
    today: between(0, 1),
    yesterday: between(1, 2),
    week: between(0, 7),
    prevWeek: between(7, 14),
    month: between(0, 30),
    prevMonth: between(30, 60),
  };
}
