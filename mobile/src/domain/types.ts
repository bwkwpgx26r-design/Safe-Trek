// Reine Domänentypen. Keine React-/Expo-Imports in src/domain (per ESLint erzwungen).

export type Level3 = 1 | 2 | 3;
export type Scale5 = 1 | 2 | 3 | 4 | 5;
export type Variant = 'A' | 'B' | 'C';

export interface EmergencyContact { name: string; phone: string }

/** Lokales Profil. `null` bedeutet "weiß ich nicht". */
export interface UserProfile {
  comfortWalkMinutes: number | null;
  maxAscentMeters: number | null;
  maxInclinePercent: number | null;
  pauseEveryMinutes: number | null;
  pauseDurationMinutes: number | null;
  needsSeating: boolean | null;
  needsToilet: boolean | null;
  heatSensitivity: Level3 | null;
  exitDistancePreference: Level3 | null;
  companionMode: 'alone' | 'accompanied' | null;
  emergencyContacts: EmergencyContact[];
}

export type ResolvedProfile = { [K in Exclude<keyof UserProfile, 'emergencyContacts'>]: NonNullable<UserProfile[K]> } & {
  emergencyContacts: EmergencyContact[];
  /** Felder, für die ein vorsichtiger Standardwert verwendet wurde. */
  defaulted: string[];
};

export interface DailyCheckInput {
  energy: Scale5;
  bodyFeeling: Scale5;
  confidence: Scale5;
  preferShorter: boolean;
}

export interface LatLon { lat: number; lon: number }

export interface Segment {
  seq: number;
  fromM: number;
  toM: number;
  minutes: number;
  /** null = unbekannt → Route wird als unvollständig ausgeschlossen. */
  inclinePercent: number | null;
  ascentM: number;
  surface: string | null;
  smoothness: string | null;
  exposed: boolean | null;
  shaded: boolean | null;
}

export type ExitType = 'bus_stop' | 'parking' | 'cable_car' | 'road' | 'hut';
export interface ExitPoint extends LatLon { id: string; type: ExitType; name: string | null; atM: number; hints: string | null; lastVerified: string | null }

export type AmenityType = 'bench' | 'toilet' | 'shade' | 'water';
export interface Amenity extends LatLon { id: string; type: AmenityType; atM: number }

/** Eine begehbare Variante einer Tour (z. B. große Runde, Abkürzung, Aussichtspunkt). */
export interface TourRoute {
  id: string;
  tourId: string;
  label: string;
  kind: 'hike' | 'nature_spot';
  shape: 'loop' | 'out_and_back' | 'point_to_point';
  start: LatLon;
  /** Segmente decken den gesamten Weg ab, bei Hin-und-zurück inklusive Rückweg. */
  segments: Segment[];
  exitPoints: ExitPoint[];
  amenities: Amenity[];
  totalAscentM: number;
  shadeShare: number | null;
}

export interface Tour {
  id: string;
  name: string;
  regionId: string;
  seasonNotes: string | null;
  verifiedAt: string | null;
  verifiedBy: string | null;
  isExample: boolean;
  routes: TourRoute[];
}

export interface WeatherHour {
  time: string; // ISO
  temperatureC: number | null;
  gustKmh: number | null;
  /** Gewitterwahrscheinlichkeit 0–100, null wenn die Quelle sie nicht liefert. */
  thunderProbability: number | null;
  precipitationProbability: number | null;
}
export interface WeatherSnapshot { source: 'brightsky' | 'open-meteo'; fetchedAt: string; hours: WeatherHour[] }

/** Text-Baustein: i18n-Schlüssel + Parameter. Die Domäne erzeugt nie fertige Sätze. */
export interface Msg { key: string; params?: Record<string, string | number> }

export interface Checkpoint { kind: 'pause' | 'midway_check' | 'turnaround'; at: string }

export interface PlanDraft {
  variant: Variant;
  tourId: string;
  tourName: string;
  routeId: string;
  routeLabel: string;
  walkMinutes: number;
  totalMinutes: number; // inkl. Pausen
  startTime: string;
  turnaroundTime: string;
  latestArrival: string;
  maxExitGapMinutes: number;
  checkpoints: Checkpoint[];
  reasons: Msg[];
  uncertainties: Msg[];
  ruleVersion: string;
}

export interface Exclusion { tourId: string; routeId: string; reasons: Msg[] }

export interface RecommendationInput {
  profile: UserProfile;
  dailyCheck: DailyCheckInput;
  tours: Tour[];
  weather: WeatherSnapshot | null;
  /** Aktuelle Zeit (für Datenalter und Wetteralter). */
  now: Date;
  /** Geplanter Start. */
  plannedStart: Date;
  /** Sonnenuntergang am Tourtag (siehe sun.ts). */
  sunset: Date;
}

export interface Recommendation {
  ruleVersion: string;
  dayFactor: number;
  effectiveMinutes: number;
  latestArrival: string;
  variants: Partial<Record<Variant, PlanDraft>>;
  /** Hinweise für den ganzen Tag (Gewitter, Hitze, Wind). */
  warnings: Msg[];
  /** Gesamt-Unsicherheiten (Wetter, Profil). */
  uncertainties: Msg[];
  suggestedEarlierStart: string | null;
  excluded: Exclusion[];
  /** Gefüllt, wenn keine Variante passt. */
  alternatives: Msg[];
}
