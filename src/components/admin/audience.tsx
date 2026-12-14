"use client";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

type DayPoint = { day: string; visits: number; views: number; signups: number };
type Ranked = { label: string; value: number };

const PERIODS = [
  { key: "1", label: "Aujourd'hui", days: 1, chart: 14 },
  { key: "7", label: "7 jours", days: 7, chart: 14 },
  { key: "30", label: "30 jours", days: 30, chart: 30 },
  { key: "365", label: "12 mois", days: 365, chart: 365 },
] as const;

const nf = new Intl.NumberFormat("fr-FR");
const sum = (a: DayPoint[], k: "visits" | "views" | "signups") => a.reduce((s, d) => s + d[k], 0);
const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

let regions: Intl.DisplayNames | null = null;
const countryName = (code: string) => {
  if (!/^[A-Z]{2}$/.test(code)) return code;
  try {
    regions ??= new Intl.DisplayNames(["fr"], { type: "region" });
    return regions.of(code) ?? code;
  } catch {
    return code;
  }
};
const PAGE_NAMES: Record<string, string> = {
  "/": "Accueil",
  "/a-propos": "À propos",
  "/contact": "Contact",
  "/risques": "Risques",
  "/conditions-generales": "Conditions générales",
  "/confidentialite": "Confidentialité",
  "/mentions-legales": "Mentions légales",
  "/account/connexion": "Connexion",
  "/account/inscription": "Inscription",
  "/account/mot-de-passe": "Mot de passe oublié",
};

function Delta({ now, before, show }: { now: number; before: number; show: boolean }) {
  if (!show) return <span className="text-[13px] font-semibold text-ink-muted">&nbsp;</span>;
  if (before === 0) return <span className="text-[13px] font-semibold text-ink-muted">{now ? "Nouveau" : "Aucune donnée avant"}</span>;
  const p = Math.round(((now - before) / before) * 100);
  return (
    <span className={cn("text-[13px] font-semibold tabular-nums", p > 0 ? "text-up" : p < 0 ? "text-down" : "text-ink-muted")}>
      {p > 0 ? "+" : ""}
      {p} % vs période précédente
    </span>
  );
}

/** Barres jour par jour (ou par semaine sur 12 mois), survol pour le détail. */
function Bars({ points, weekly }: { points: DayPoint[]; weekly: boolean }) {
  const data = useMemo(() => {
    if (!weekly) return points.map((p) => ({ ...p, label: fmtDay(p.day, { weekday: "short", day: "numeric", month: "short" }) }));
    const out: (DayPoint & { label: string })[] = [];
    // Semaines comptées depuis aujourd'hui, pour que la dernière barre soit une semaine complète.
    for (let end = points.length; end > 0; end -= 7) {
      const w = points.slice(Math.max(0, end - 7), end);
      out.push({ day: w[0].day, visits: sum(w, "visits"), views: sum(w, "views"), signups: sum(w, "signups"), label: `Semaine du ${fmtDay(w[0].day, { day: "numeric", month: "short" })}` });
    }
    return out.reverse();
  }, [points, weekly]);
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.views));
  const cur = hover ?? data.length - 1;
  const d = data[cur];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <span className="font-semibold first-letter:uppercase">{d?.label}</span>
        <span className="flex gap-4 tabular-nums">
          <span>
            <b>{nf.format(d?.visits ?? 0)}</b> <span className="text-ink-muted">visites</span>
          </span>
          <span>
            <b>{nf.format(d?.views ?? 0)}</b> <span className="text-ink-muted">pages vues</span>
          </span>
          <span>
            <b>{nf.format(d?.signups ?? 0)}</b> <span className="text-ink-muted">inscrits</span>
          </span>
        </span>
      </div>
      <div className="relative flex h-44 items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
        {[0.25, 0.5, 0.75].map((g) => (
          <span key={g} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${g * 100}%` }} />
        ))}
        {data.map((p, i) => (
          <button
            key={p.day}
            type="button"
            aria-label={`${p.label} : ${p.visits} visites, ${p.views} pages vues`}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onClick={() => setHover(i)}
            className="group relative flex h-full min-w-0 flex-1 items-end"
          >
            <span className={cn("absolute inset-x-0 bottom-0 rounded-t-[3px] bg-ink/10 transition-colors", i === cur && "bg-ink/20")} style={{ height: `${(p.views / max) * 100}%` }} />
            <span
              className={cn("relative w-full rounded-t-[3px] transition-[height,background-color] duration-500 ease-out", i === cur ? "bg-ink" : "bg-flash group-hover:bg-flash-hover")}
              style={{ height: `${Math.max(p.visits ? 2 : 0, (p.visits / max) * 100)}%` }}
            />
          </button>
        ))}
      </div>
      <div className="flex justify-between text-[12px] text-ink-muted tabular-nums">
        <span>{data[0] && fmtDay(data[0].day, { day: "numeric", month: "short" })}</span>
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-[2px] bg-flash" /> Visites
          </span>
          <span className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-[2px] bg-ink/15" /> Pages vues
          </span>
        </span>
        <span>{data.at(-1) && fmtDay(data.at(-1)!.day, { day: "numeric", month: "short" })}</span>
      </div>
    </div>
  );
}

function RankList({ title, items, format = (s) => s, empty }: { title: string; items: Ranked[]; format?: (s: string) => string; empty: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-caption text-ink-muted">{title}</span>
      {items.length === 0 && <span className="text-sm text-ink-muted">{empty}</span>}
      {items.map((it) => (
        <div key={it.label} className="relative flex items-center justify-between gap-3 overflow-hidden rounded-md px-2.5 py-1.5 text-sm">
          <span className="absolute inset-y-0 left-0 rounded-md bg-flash-soft" style={{ width: `${(it.value / max) * 100}%` }} />
          <span className="relative truncate font-medium">{format(it.label)}</span>
          <span className="relative font-semibold tabular-nums">{nf.format(it.value)}</span>
        </div>
      ))}
    </div>
  );
}

/** Audience du site public : visites, pages vues, inscriptions, provenance. */
export function AudiencePanel({ series, pages, sources, countries, devices }: { series: DayPoint[]; pages: Ranked[]; sources: Ranked[]; countries: Ranked[]; devices: Ranked[] }) {
  const [key, setKey] = useState<(typeof PERIODS)[number]["key"]>("7");
  const period = PERIODS.find((p) => p.key === key)!;
  const now = series.slice(-period.days);
  const before = series.slice(-period.days * 2, -period.days);
  const hasBefore = period.days < 365;
  const visits = sum(now, "visits");
  const views = sum(now, "views");
  const signups = sum(now, "signups");
  const conv = visits ? (signups / visits) * 100 : 0;
  const empty = sum(series, "views") === 0;

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Période" className="flex w-fit gap-1 rounded-full bg-surface-sunken p-1">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            role="tab"
            aria-selected={p.key === key}
            onClick={() => setKey(p.key)}
            className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors", p.key === key ? "bg-ink text-ink-inverse" : "text-ink-muted hover:text-ink")}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Visites", value: visits, before: sum(before, "visits") },
          { label: "Pages vues", value: views, before: sum(before, "views") },
          { label: "Inscriptions", value: signups, before: sum(before, "signups") },
        ].map((k) => (
          <div key={k.label} className="flex flex-col gap-1 rounded-lg border border-line bg-surface p-4">
            <span className="text-caption text-ink-muted">{k.label}</span>
            <span className="text-[26px] leading-8 font-bold tracking-tight tabular-nums">{nf.format(k.value)}</span>
            <Delta now={k.value} before={k.before} show={hasBefore} />
          </div>
        ))}
        <div className="flex flex-col gap-1 rounded-lg border border-line bg-surface p-4">
          <span className="text-caption text-ink-muted">Taux d&apos;inscription</span>
          <span className="text-[26px] leading-8 font-bold tracking-tight tabular-nums">{conv.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %</span>
          <span className="text-[13px] font-semibold text-ink-muted">Inscrits / visites</span>
        </div>
      </div>

      {empty ? (
        <p className="m-0 rounded-lg border border-dashed border-line-strong p-6 text-center text-sm text-ink-muted">La mesure d&apos;audience vient de démarrer : les premières visites apparaîtront ici dès demain.</p>
      ) : (
        <Bars points={series.slice(-period.chart)} weekly={period.chart === 365} />
      )}

      <div className="grid gap-5 border-t border-line pt-4 sm:grid-cols-2 xl:grid-cols-4">
        <RankList title="Pages les plus vues · 30 j" items={pages} format={(p) => PAGE_NAMES[p] ?? p} empty="Pas encore de données" />
        <RankList title="Provenance · 30 j" items={sources} empty="Pas encore de données" />
        <RankList title="Pays · 30 j" items={countries} format={countryName} empty="Pas encore de données" />
        <RankList title="Appareils · 30 j" items={devices} format={(d) => d[0].toUpperCase() + d.slice(1)} empty="Pas encore de données" />
      </div>
      <p className="m-0 text-[12px] text-ink-muted">
        Mesure sans cookie, sans adresse IP conservée, admins exclus. Une visite correspond à un visiteur unique par jour. Données conservées 13 mois.
      </p>
    </div>
  );
}
