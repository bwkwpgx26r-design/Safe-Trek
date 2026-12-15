import type { DailyCheckInput, Recommendation } from '../../domain/types';
import { getDb } from '../db';

const localDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export async function saveDailyCheck(c: DailyCheckInput, dayFactor: number, ruleVersion: string): Promise<number> {
  const db = await getDb();
  const now = new Date();
  const res = await db.runAsync(
    'INSERT INTO daily_check (date, energy, body_feeling, confidence, prefer_shorter, day_factor, rule_version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [localDate(now), c.energy, c.bodyFeeling, c.confidence, c.preferShorter ? 1 : 0, dayFactor, ruleVersion, now.toISOString()],
  );
  return res.lastInsertRowId;
}

/** Speichert jede Empfehlung mit Eingaben, Regelversion und Wetterstand (Nachvollziehbarkeit). */
export async function saveRecommendation(id: string, dailyCheckId: number | null, inputs: unknown, result: Recommendation, weatherFetchedAt: string | null) {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO recommendation (id, created_at, daily_check_id, rule_version, weather_fetched_at, inputs_json, result_json) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, new Date().toISOString(), dailyCheckId, result.ruleVersion, weatherFetchedAt, JSON.stringify(inputs), JSON.stringify(result)],
  );
}
