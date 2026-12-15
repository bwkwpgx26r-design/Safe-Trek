import { getDb } from '../db';

export const CONSENT_TEXT_VERSION = '2026-12-15';

export async function hasProfileConsent(): Promise<boolean> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>("SELECT count(*) AS n FROM consent WHERE kind = 'profile_processing' AND revoked_at IS NULL");
  return !!row?.n;
}

export async function grantProfileConsent(): Promise<void> {
  const db = await getDb();
  await db.runAsync("INSERT INTO consent (kind, text_version, granted_at) VALUES ('profile_processing', ?, ?)", [CONSENT_TEXT_VERSION, new Date().toISOString()]);
}
