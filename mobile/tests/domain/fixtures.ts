import type { DailyCheckInput, Tour, TourRoute, UserProfile, WeatherSnapshot, Amenity, ExitPoint } from '../../src/domain/types';

export const profile = (over: Partial<UserProfile> = {}): UserProfile => ({
  comfortWalkMinutes: 120,
  maxAscentMeters: 300,
  maxInclinePercent: 12,
  pauseEveryMinutes: 30,
  pauseDurationMinutes: 10,
  needsSeating: false,
  needsToilet: false,
  heatSensitivity: 2,
  exitDistancePreference: 2,
  companionMode: 'alone',
  emergencyContacts: [],
  ...over,
});

export const goodDay: DailyCheckInput = { energy: 5, bodyFeeling: 5, confidence: 5, preferShorter: false };

let n = 0;
/** Route aus gleich langen Segmenten (je 10 min, 500 m). */
export function route(opts: {
  id?: string; tourId?: string; minutes: number; incline?: number | null; ascent?: number; exposed?: boolean | null;
  exitsAtMinutes?: number[]; kind?: 'hike' | 'nature_spot'; shade?: number | null; amenities?: Partial<Amenity>[];
}): TourRoute {
  const id = opts.id ?? `r${++n}`;
  const segs = Math.max(1, Math.round(opts.minutes / 10));
  const per = opts.minutes / segs;
  const segments = Array.from({ length: segs }, (_, i) => ({
    seq: i, fromM: i * 500, toM: (i + 1) * 500, minutes: per,
    inclinePercent: opts.incline === undefined ? 5 : opts.incline,
    ascentM: 0, surface: 'gravel', smoothness: 'good',
    exposed: opts.exposed === undefined ? false : opts.exposed, shaded: null,
  }));
  const exits = (opts.exitsAtMinutes ?? Array.from({ length: segs - 1 }, (_, i) => (i + 1) * per)).map((m, i): ExitPoint => ({
    id: `${id}-e${i}`, type: 'bus_stop', name: null, lat: 47.5, lon: 11.1, atM: (m / per) * 500, hints: null, lastVerified: null,
  }));
  return {
    id, tourId: opts.tourId ?? 't1', label: id, kind: opts.kind ?? 'hike', shape: 'loop',
    start: { lat: 47.5, lon: 11.1 }, segments, exitPoints: exits,
    amenities: (opts.amenities ?? []).map((a, i) => ({ id: `${id}-a${i}`, type: 'bench', lat: 47.5, lon: 11.1, atM: 0, ...a }) as Amenity),
    totalAscentM: opts.ascent ?? 50, shadeShare: opts.shade ?? null,
  };
}

export function tour(id: string, routes: TourRoute[], over: Partial<Tour> = {}): Tour {
  return {
    id, name: `Tour ${id}`, regionId: 'pilot', seasonNotes: null, verifiedAt: '2026-06-01', verifiedBy: 'test', isExample: true,
    routes: routes.map((r) => ({ ...r, tourId: id })), ...over,
  };
}

// 15. Juli 2026, Ortszeit (TZ=Europe/Berlin in Tests)
export const NOW = new Date('2026-07-15T08:00:00+02:00');
export const START = new Date('2026-07-15T10:00:00+02:00');
export const SUNSET = new Date('2026-07-15T21:10:00+02:00');

export function weather(over: { temp?: number; gust?: number; thunder?: number | null; precip?: number; fetchedAt?: string } = {}): WeatherSnapshot {
  const hours = Array.from({ length: 16 }, (_, i) => ({
    time: new Date(new Date('2026-07-15T06:00:00+02:00').getTime() + i * 3_600_000).toISOString(),
    temperatureC: over.temp ?? 20,
    gustKmh: over.gust ?? 15,
    thunderProbability: over.thunder === undefined ? 0 : over.thunder,
    precipitationProbability: over.precip ?? 10,
  }));
  return { source: 'brightsky', fetchedAt: over.fetchedAt ?? '2026-07-15T07:40:00+02:00', hours };
}

export const baseInput = (over: Partial<Parameters<typeof import('../../src/domain/recommend').recommend>[0]> = {}) => ({
  profile: profile(),
  dailyCheck: goodDay,
  tours: [] as Tour[],
  weather: weather(),
  now: NOW,
  plannedStart: START,
  sunset: SUNSET,
  ...over,
});
