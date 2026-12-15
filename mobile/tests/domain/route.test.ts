import { maxExitGapMinutes, minuteAt, pauseCount, totalWithPauses, walkMinutes } from '../../src/domain/route';
import { resolveProfile } from '../../src/domain/profile';
import { defaultRules as rules } from '../../src/config/rules';
import { profile, route } from './fixtures';

describe('Routen-Kennzahlen', () => {
  it('zählt Pausen nur unterwegs, nicht am Ziel', () => {
    expect(pauseCount(30, 30)).toBe(0);
    expect(pauseCount(60, 30)).toBe(1);
    expect(pauseCount(61, 30)).toBe(2);
  });
  it('rechnet Gehzeit inklusive Pausen', () => {
    expect(totalWithPauses(90, 30, 10)).toBe(110);
  });
  it('interpoliert Gehminuten innerhalb eines Segments', () => {
    const r = route({ minutes: 20 }); // 2 Segmente à 10 min / 500 m
    expect(minuteAt(r, 750)).toBeCloseTo(15);
    expect(walkMinutes(r)).toBe(20);
  });
  it('größter Ausstiegsabstand ohne Ausstiege = gesamte Gehzeit', () => {
    expect(maxExitGapMinutes(route({ minutes: 60, exitsAtMinutes: [] }))).toBe(60);
  });
  it('größter Ausstiegsabstand mit Ausstiegen', () => {
    expect(maxExitGapMinutes(route({ minutes: 60, exitsAtMinutes: [20, 30] }))).toBe(30);
  });
});

describe('Profil mit "weiß ich nicht"', () => {
  it('ersetzt fehlende Angaben durch vorsichtige Standardwerte und merkt sie sich', () => {
    const p = resolveProfile(profile({ maxInclinePercent: null, needsSeating: null }), rules);
    expect(p.maxInclinePercent).toBe(rules.profileDefaults.maxInclinePercent);
    expect(p.needsSeating).toBe(true);
    expect(p.defaulted).toEqual(['maxInclinePercent', 'needsSeating']);
  });
  it('behält angegebene Werte', () => {
    expect(resolveProfile(profile(), rules).defaulted).toEqual([]);
  });
});
