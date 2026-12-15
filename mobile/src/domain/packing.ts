import type { RuleConfig } from '../config/rules';
import { resolveProfile } from './profile';
import type { Msg, UserProfile } from './types';
import type { WindowWeather } from './weather';

export interface PackingItem { item: Msg; because: Msg }

/**
 * Packliste. `personalized=false` ist die Basis-Packliste (Free), `true` nutzt Profil, Dauer und Wetter (Pro).
 * Medikamente werden nie benannt.
 */
export function packingList(args: {
  totalMinutes: number;
  weather: WindowWeather | null;
  profile: UserProfile;
  personalized: boolean;
}, rules: RuleConfig): PackingItem[] {
  const r = rules.packing;
  const items: PackingItem[] = [
    { item: { key: 'packing.phoneCharged' }, because: { key: 'packing.because.emergency' } },
    { item: { key: 'packing.powerbank' }, because: { key: 'packing.because.always' } },
    { item: { key: 'packing.rescueBlanket' }, because: { key: 'packing.because.always' } },
    { item: { key: 'packing.ownMedication' }, because: { key: 'packing.because.ifNeeded' } },
  ];
  if (!args.personalized) {
    items.splice(0, 0, { item: { key: 'packing.water' }, because: { key: 'packing.because.always' } });
    items.push({ item: { key: 'packing.rainJacket' }, because: { key: 'packing.because.weatherChanges' } });
    return items;
  }

  const p = resolveProfile(args.profile, rules);
  const hours = args.totalMinutes / 60;
  const liters = Math.max(r.waterMinimumLiters, Math.ceil((hours * r.waterLitersPerHour) / r.waterRoundingLiters) * r.waterRoundingLiters);
  items.splice(0, 0, { item: { key: 'packing.waterLiters', params: { liters } }, because: { key: 'packing.because.water', params: { minutes: args.totalMinutes } } });

  const w = args.weather;
  if (!w || !w.hasData) items.push({ item: { key: 'packing.rainJacket' }, because: { key: 'packing.because.weatherUnknown' } });
  else {
    if ((w.maxPrecipitation ?? 0) >= r.rainFromPrecipitationPercent)
      items.push({ item: { key: 'packing.rainJacket' }, because: { key: 'packing.because.rain', params: { percent: w.maxPrecipitation ?? 0 } } });
    if (w.minTempC !== null && w.minTempC < r.warmLayerBelowC)
      items.push({ item: { key: 'packing.warmLayer' }, because: { key: 'packing.because.cool', params: { temperature: w.minTempC } } });
    if (w.maxTempC !== null && w.maxTempC >= r.sunProtectionFromC)
      items.push({ item: { key: 'packing.sunProtection' }, because: { key: 'packing.because.warm', params: { temperature: w.maxTempC } } });
  }
  if (args.totalMinutes >= r.snackFromMinutes) items.push({ item: { key: 'packing.snack' }, because: { key: 'packing.because.long', params: { minutes: args.totalMinutes } } });
  if (p.needsSeating) items.push({ item: { key: 'packing.seatCushion' }, because: { key: 'packing.because.seating' } });
  return items;
}
