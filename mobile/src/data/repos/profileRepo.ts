import type { UserProfile } from '../../domain/types';
import { getDb } from '../db';

type Row = {
  comfort_walk_minutes: number | null; max_ascent_meters: number | null; max_incline_percent: number | null;
  pause_every_minutes: number | null; pause_duration_minutes: number | null; needs_seating: number | null; needs_toilet: number | null;
  heat_sensitivity: 1 | 2 | 3 | null; exit_distance_preference: 1 | 2 | 3 | null; companion_mode: 'alone' | 'accompanied' | null;
};

const bool = (v: number | null) => (v === null ? null : v === 1);
const int = (v: boolean | null) => (v === null ? null : v ? 1 : 0);

export async function loadProfile(): Promise<UserProfile | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<Row>('SELECT * FROM user_profile WHERE id = 1');
  if (!r) return null;
  const contacts = await db.getAllAsync<{ name: string; phone: string }>('SELECT name, phone FROM emergency_contact ORDER BY sort_order');
  return {
    comfortWalkMinutes: r.comfort_walk_minutes, maxAscentMeters: r.max_ascent_meters, maxInclinePercent: r.max_incline_percent,
    pauseEveryMinutes: r.pause_every_minutes, pauseDurationMinutes: r.pause_duration_minutes,
    needsSeating: bool(r.needs_seating), needsToilet: bool(r.needs_toilet), heatSensitivity: r.heat_sensitivity,
    exitDistancePreference: r.exit_distance_preference, companionMode: r.companion_mode, emergencyContacts: contacts,
  };
}

export async function saveProfile(p: UserProfile): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO user_profile (id, comfort_walk_minutes, max_ascent_meters, max_incline_percent, pause_every_minutes, pause_duration_minutes,
       needs_seating, needs_toilet, heat_sensitivity, exit_distance_preference, companion_mode, created_at, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET comfort_walk_minutes=excluded.comfort_walk_minutes, max_ascent_meters=excluded.max_ascent_meters,
       max_incline_percent=excluded.max_incline_percent, pause_every_minutes=excluded.pause_every_minutes,
       pause_duration_minutes=excluded.pause_duration_minutes, needs_seating=excluded.needs_seating, needs_toilet=excluded.needs_toilet,
       heat_sensitivity=excluded.heat_sensitivity, exit_distance_preference=excluded.exit_distance_preference,
       companion_mode=excluded.companion_mode, updated_at=excluded.updated_at`,
    [p.comfortWalkMinutes, p.maxAscentMeters, p.maxInclinePercent, p.pauseEveryMinutes, p.pauseDurationMinutes,
      int(p.needsSeating), int(p.needsToilet), p.heatSensitivity, p.exitDistancePreference, p.companionMode, now, now],
  );
}
