import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import m001 from './migrations/001_init';

// TODO(Datenschutz): SQLCipher aktivieren (expo-sqlite Config-Plugin `useSQLCipher`, Schlüssel in expo-secure-store).
// Geht erst im Development Build, nicht in Expo Go.

const MIGRATIONS: { version: number; sql: string }[] = [{ version: 1, sql: m001 }];

let dbPromise: Promise<SQLiteDatabase> | null = null;

export function getDb(): Promise<SQLiteDatabase> {
  if (!dbPromise) dbPromise = open();
  return dbPromise;
}

async function open(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync('safetrek.db');
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  const hasTable = await db.getFirstAsync<{ n: number }>("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name='schema_migration'");
  let current = 0;
  if (hasTable?.n) {
    const row = await db.getFirstAsync<{ v: number | null }>('SELECT max(version) AS v FROM schema_migration');
    current = row?.v ?? 0;
  }
  for (const m of MIGRATIONS.filter((x) => x.version > current)) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(m.sql);
      await db.runAsync('INSERT INTO schema_migration (version, applied_at) VALUES (?, ?)', [m.version, new Date().toISOString()]);
    });
  }
  return db;
}

/** "Alle Daten löschen": persönliche Daten weg, öffentlicher Tour-Cache bleibt. */
export async function deleteAllPersonalData(): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const t of ['debrief', 'trip_event', 'packing_item', 'plan_checkpoint', 'tour_plan', 'recommendation', 'daily_check', 'emergency_contact', 'user_profile', 'consent', 'weather_cache']) {
      await db.execAsync(`DELETE FROM ${t}`);
    }
  });
}
