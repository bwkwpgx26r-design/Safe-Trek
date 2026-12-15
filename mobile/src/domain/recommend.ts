import type { RuleConfig } from '../config/rules';
import { computeDayFactor } from './dayFactor';
import { resolveProfile } from './profile';
import { count, hasMissingData, isExposed, maxExitGapMinutes, maxIncline, pauseCount, totalWithPauses, walkMinutes } from './route';
import { addMinutes, minutesBetween } from './time';
import type {
  Checkpoint, Exclusion, Msg, PlanDraft, Recommendation, RecommendationInput, ResolvedProfile, Tour, TourRoute, Variant,
} from './types';
import { summarizeWindow, weatherFlags, type WeatherFlags, type WindowWeather } from './weather';

interface Candidate {
  tour: Tour;
  route: TourRoute;
  walk: number;
  total: number;
  gap: number;
  ww: WindowWeather;
  flags: WeatherFlags;
  stale: boolean;
}

const DAY = 86_400_000;

/** Prüft harte Ausschlüsse. Leere Liste = Route ist heute möglich. */
function exclusionReasons(c: Omit<Candidate, 'stale'>, p: ResolvedProfile, dayFactor: number, start: Date, latestArrival: Date, rules: RuleConfig): Msg[] {
  const r = c.route;
  if (hasMissingData(r)) return [{ key: 'excluded.missingData' }];
  const out: Msg[] = [];
  const incline = maxIncline(r);
  if (incline > p.maxInclinePercent) out.push({ key: 'excluded.tooSteep', params: { incline, max: p.maxInclinePercent } });
  const maxAscent = Math.round(p.maxAscentMeters * dayFactor);
  if (r.totalAscentM > maxAscent) out.push({ key: 'excluded.tooMuchAscent', params: { ascent: r.totalAscentM, max: maxAscent } });
  const allowedGap = rules.exitDistanceMinutes[String(p.exitDistancePreference) as '1' | '2' | '3'];
  if (c.gap > allowedGap) out.push({ key: 'excluded.exitsTooFarApart', params: { gap: c.gap, max: allowedGap } });
  if (isExposed(r) && c.flags.thunder) out.push({ key: 'excluded.exposedThunder', params: { percent: c.ww.maxThunder ?? 0 } });
  if (isExposed(r) && c.flags.windy) out.push({ key: 'excluded.exposedWind', params: { gust: c.ww.maxGustKmh ?? 0 } });
  if (addMinutes(start, c.total) > latestArrival) out.push({ key: 'excluded.tooLate' });
  return out;
}

function score(c: Candidate, cap: number, p: ResolvedProfile, rules: RuleConfig): number {
  const w = rules.ranking;
  let s = w.fitWeight * Math.min(1, c.total / cap);
  if (c.flags.hot) s += w.shadeWeightWhenHot * (c.route.shadeShare ?? 0);
  const benchesPerHour = count(c.route.amenities, 'bench') / Math.max(1, c.walk / 60);
  if (p.needsSeating && benchesPerHour >= w.benchesPerHourForSeating) s += w.seatingWeight;
  if (p.needsToilet && count(c.route.amenities, 'toilet') > 0) s += w.toiletWeight;
  if (c.stale) s -= w.staleDataPenalty;
  return s;
}

function reasonsFor(c: Candidate, cap: number, p: ResolvedProfile, maxAscent: number): Msg[] {
  const r = c.route;
  const out: Msg[] = [];
  if (r.kind === 'nature_spot') out.push({ key: 'reason.natureSpot', params: { minutes: c.total } });
  else out.push({ key: 'reason.fitsTime', params: { minutes: c.total, budget: Math.round(cap) } });
  out.push({ key: 'reason.exitsEvery', params: { minutes: c.gap } });
  const benches = count(r.amenities, 'bench');
  if (c.flags.hot && (r.shadeShare ?? 0) >= 0.5) out.push({ key: 'reason.shady', params: { percent: Math.round((r.shadeShare ?? 0) * 100) } });
  else if (p.needsSeating && benches > 0) out.push({ key: 'reason.benches', params: { count: benches } });
  else if (p.needsToilet && count(r.amenities, 'toilet') > 0) out.push({ key: 'reason.toilet' });
  else out.push({ key: 'reason.ascent', params: { ascent: r.totalAscentM, max: maxAscent } });
  return out.slice(0, 3);
}

function routeUncertainties(c: Candidate, p: ResolvedProfile): Msg[] {
  const out: Msg[] = [];
  if (!c.tour.verifiedAt) out.push({ key: 'uncertainty.tourUnverified' });
  else if (c.stale) out.push({ key: 'uncertainty.tourDataOld', params: { verifiedAt: c.tour.verifiedAt } });
  if (p.needsToilet && count(c.route.amenities, 'toilet') === 0) out.push({ key: 'uncertainty.noToiletKnown' });
  if (c.tour.isExample) out.push({ key: 'uncertainty.exampleTour' });
  return out;
}

function checkpoints(start: Date, c: Candidate, p: ResolvedProfile, turnaround: Date, rules: RuleConfig): Checkpoint[] {
  const out: Checkpoint[] = [];
  const n = pauseCount(c.walk, p.pauseEveryMinutes);
  for (let k = 1; k <= n; k++) {
    out.push({ kind: 'pause', at: addMinutes(start, k * p.pauseEveryMinutes + (k - 1) * p.pauseDurationMinutes).toISOString() });
  }
  if (rules.timing.midwayCheck && c.route.kind === 'hike') out.push({ kind: 'midway_check', at: addMinutes(start, c.total / 2).toISOString() });
  out.push({ kind: 'turnaround', at: turnaround.toISOString() });
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

function atLocalTime(day: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
}

export function recommend(input: RecommendationInput, rules: RuleConfig): Recommendation {
  const p = resolveProfile(input.profile, rules);
  const dayFactor = computeDayFactor(input.dailyCheck, rules);
  const effectiveMinutes = Math.round(p.comfortWalkMinutes * dayFactor);
  const start = input.plannedStart;
  const latestArrival = addMinutes(input.sunset, -rules.timing.sunsetBufferMinutes);
  const maxAscent = Math.round(p.maxAscentMeters * dayFactor);
  const caps: Record<Variant, number> = {
    A: effectiveMinutes * rules.variants.A,
    B: effectiveMinutes * rules.variants.B,
    C: effectiveMinutes * rules.variants.C,
  };

  // ── Gesamt-Unsicherheiten und Tageshinweise ──
  const uncertainties: Msg[] = [];
  const warnings: Msg[] = [];
  if (p.defaulted.length) uncertainties.push({ key: 'uncertainty.profileDefaults', params: { fields: p.defaulted.join(',') } });
  if (!input.weather) uncertainties.push({ key: 'uncertainty.noWeather' });
  else {
    const age = Math.round(minutesBetween(new Date(input.weather.fetchedAt), input.now));
    if (age > rules.weather.maxAgeMinutes) uncertainties.push({ key: 'uncertainty.weatherOld', params: { fetchedAt: input.weather.fetchedAt, minutes: age } });
  }
  const dayWindow = summarizeWindow(input.weather, start, addMinutes(start, Math.max(effectiveMinutes, 60)));
  if (input.weather && !dayWindow.hasData) uncertainties.push({ key: 'uncertainty.noWeatherForWindow' });
  if (dayWindow.hasData && dayWindow.maxThunder === null) uncertainties.push({ key: 'uncertainty.thunderUnknown' });
  const dayFlags = weatherFlags(dayWindow, p.heatSensitivity, rules);
  if (dayFlags.thunder) warnings.push({ key: 'warning.thunder', params: { percent: dayWindow.maxThunder ?? 0 } });
  if (dayFlags.windy) warnings.push({ key: 'warning.wind', params: { gust: dayWindow.maxGustKmh ?? 0 } });
  let suggestedEarlierStart: string | null = null;
  if (dayFlags.hot) {
    warnings.push({ key: 'warning.heat', params: { temperature: dayWindow.maxTempC ?? 0 } });
    const early = atLocalTime(start, rules.weather.heatSuggestedLatestStart);
    if (start > early && early > input.now) suggestedEarlierStart = early.toISOString();
  }

  // ── Kandidaten bewerten ──
  const eligible: Candidate[] = [];
  const excluded: Exclusion[] = [];
  for (const tour of input.tours) {
    const stale = !!tour.verifiedAt && (input.now.getTime() - new Date(tour.verifiedAt).getTime()) / DAY > rules.tourData.maxAgeDays;
    for (const route of tour.routes) {
      const walk = walkMinutes(route);
      const total = totalWithPauses(walk, p.pauseEveryMinutes, p.pauseDurationMinutes);
      const gap = route.segments.length ? maxExitGapMinutes(route) : 0;
      const ww = summarizeWindow(input.weather, start, addMinutes(start, Math.max(total, 1)));
      const flags = weatherFlags(ww, p.heatSensitivity, rules);
      const base = { tour, route, walk, total, gap, ww, flags };
      const reasons = exclusionReasons(base, p, dayFactor, start, latestArrival, rules);
      const tooLong = route.kind === 'hike' ? total > caps.A : total > effectiveMinutes;
      if (!reasons.length && tooLong) reasons.push({ key: 'excluded.tooLongToday', params: { minutes: total, budget: Math.round(caps.A) } });
      if (reasons.length) excluded.push({ tourId: tour.id, routeId: route.id, reasons });
      else eligible.push({ ...base, stale });
    }
  }

  // ── A / B / C zuweisen: erst verschiedene Touren, dann Varianten derselben Tour ──
  const variants: Partial<Record<Variant, PlanDraft>> = {};
  const usedRoutes = new Set<string>();
  const usedTours = new Set<string>();
  for (const v of ['A', 'B', 'C'] as const) {
    const cap = caps[v];
    const fits = eligible.filter((c) => !usedRoutes.has(c.route.id) && (
      c.route.kind === 'hike' ? c.total <= cap : v === 'C' && rules.variants.allowNatureSpotForC
    ));
    if (!fits.length) continue;
    const fresh = fits.filter((c) => !usedTours.has(c.tour.id));
    const pool = fresh.length ? fresh : fits;
    const best = pool.reduce((a, b) => (score(b, cap, p, rules) > score(a, cap, p, rules) ? b : a));
    usedRoutes.add(best.route.id);
    usedTours.add(best.tour.id);

    const turnaround = new Date(Math.min(
      addMinutes(start, best.total / 2 + rules.timing.turnaroundSlackMinutes).getTime(),
      addMinutes(latestArrival, -best.total / 2).getTime(),
    ));
    variants[v] = {
      variant: v,
      tourId: best.tour.id,
      tourName: best.tour.name,
      routeId: best.route.id,
      routeLabel: best.route.label,
      walkMinutes: best.walk,
      totalMinutes: best.total,
      startTime: start.toISOString(),
      turnaroundTime: turnaround.toISOString(),
      latestArrival: latestArrival.toISOString(),
      maxExitGapMinutes: best.gap,
      checkpoints: checkpoints(start, best, p, turnaround, rules),
      reasons: reasonsFor(best, cap, p, maxAscent),
      uncertainties: routeUncertainties(best, p),
      ruleVersion: rules.version,
    };
  }

  const alternatives: Msg[] = Object.keys(variants).length
    ? []
    : [{ key: 'alternative.shortNatureMoment' }, { key: 'alternative.otherDay' }, { key: 'alternative.restIsGood' }];

  return {
    ruleVersion: rules.version,
    dayFactor,
    effectiveMinutes,
    latestArrival: latestArrival.toISOString(),
    variants,
    warnings,
    uncertainties,
    suggestedEarlierStart,
    excluded,
    alternatives,
  };
}
