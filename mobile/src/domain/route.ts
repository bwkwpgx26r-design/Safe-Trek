import type { Amenity, TourRoute } from './types';

export const walkMinutes = (r: TourRoute) => Math.round(r.segments.reduce((s, x) => s + x.minutes, 0));

/** Anzahl Pausen unterwegs (keine Pause direkt am Ziel). */
export function pauseCount(walk: number, every: number): number {
  if (walk <= 0 || every <= 0) return 0;
  return Math.max(0, Math.ceil(walk / every) - 1);
}

export const totalWithPauses = (walk: number, every: number, duration: number) => walk + pauseCount(walk, every) * duration;

export function hasMissingData(r: TourRoute): boolean {
  if (r.kind === 'hike' && r.segments.length === 0) return true;
  return r.segments.some((s) => s.inclinePercent === null || s.exposed === null || !(s.minutes > 0) || s.toM <= s.fromM);
}

export const isExposed = (r: TourRoute) => r.segments.some((s) => s.exposed === true);
export const maxIncline = (r: TourRoute) => r.segments.reduce((m, s) => Math.max(m, s.inclinePercent ?? 0), 0);

/** Gehminuten bis zu einer Position (Meter entlang der Route), linear innerhalb des Segments. */
export function minuteAt(r: TourRoute, atM: number): number {
  let acc = 0;
  for (const s of [...r.segments].sort((a, b) => a.seq - b.seq)) {
    if (atM >= s.toM) { acc += s.minutes; continue; }
    if (atM > s.fromM) acc += ((atM - s.fromM) / (s.toM - s.fromM)) * s.minutes;
    break;
  }
  return acc;
}

/** Größter Abstand in Gehminuten zwischen zwei Ausstiegen. Start und Ziel zählen als Ausstieg. */
export function maxExitGapMinutes(r: TourRoute): number {
  const total = walkMinutes(r);
  const points = [0, total, ...r.exitPoints.map((e) => minuteAt(r, e.atM))].sort((a, b) => a - b);
  let gap = 0;
  for (let i = 1; i < points.length; i++) gap = Math.max(gap, points[i] - points[i - 1]);
  return Math.round(gap);
}

export const count = (as: Amenity[], type: Amenity['type']) => as.filter((a) => a.type === type).length;
