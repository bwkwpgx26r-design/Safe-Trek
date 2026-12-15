import type { RuleConfig } from '../config/rules';
import type { ResolvedProfile, UserProfile } from './types';

/** Ersetzt "weiß ich nicht" (null) durch vorsichtige Standardwerte und merkt sich, welche Felder betroffen sind. */
export function resolveProfile(p: UserProfile, rules: RuleConfig): ResolvedProfile {
  const d = rules.profileDefaults;
  const defaulted: string[] = [];
  const pick = <T>(key: string, value: T | null, fallback: T): T => {
    if (value === null || value === undefined) { defaulted.push(key); return fallback; }
    return value;
  };
  return {
    comfortWalkMinutes: pick('comfortWalkMinutes', p.comfortWalkMinutes, d.comfortWalkMinutes),
    maxAscentMeters: pick('maxAscentMeters', p.maxAscentMeters, d.maxAscentMeters),
    maxInclinePercent: pick('maxInclinePercent', p.maxInclinePercent, d.maxInclinePercent),
    pauseEveryMinutes: pick('pauseEveryMinutes', p.pauseEveryMinutes, d.pauseEveryMinutes),
    pauseDurationMinutes: pick('pauseDurationMinutes', p.pauseDurationMinutes, d.pauseDurationMinutes),
    needsSeating: pick('needsSeating', p.needsSeating, d.needsSeating),
    needsToilet: pick('needsToilet', p.needsToilet, d.needsToilet),
    heatSensitivity: pick('heatSensitivity', p.heatSensitivity, d.heatSensitivity),
    exitDistancePreference: pick('exitDistancePreference', p.exitDistancePreference, d.exitDistancePreference),
    companionMode: pick('companionMode', p.companionMode, d.companionMode),
    emergencyContacts: p.emergencyContacts,
    defaulted,
  };
}
