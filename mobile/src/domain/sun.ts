import * as SunCalc from 'suncalc';
import type { LatLon } from './types';

/** Sonnenuntergang für einen Ort und Tag. Rein rechnerisch, funktioniert offline. null nur in Polarregionen. */
export function sunsetAt(date: Date, where: LatLon): Date | null {
  return SunCalc.getTimes(date, where.lat, where.lon).sunset ?? null;
}
