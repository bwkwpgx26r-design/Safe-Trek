import { defaultRules as rules } from '../../src/config/rules';
import { packingList } from '../../src/domain/packing';
import type { WindowWeather } from '../../src/domain/weather';
import { profile } from './fixtures';

const ww = (over: Partial<WindowWeather> = {}): WindowWeather => ({
  hasData: true, maxThunder: 0, maxTempC: 18, minTempC: 14, maxGustKmh: 10, maxPrecipitation: 0, ...over,
});
const keys = (items: { item: { key: string } }[]) => items.map((i) => i.item.key);

describe('Packliste', () => {
  it('Wasser = Stunden × 0,5 l, auf 0,25 l aufgerundet', () => {
    const list = packingList({ totalMinutes: 150, weather: ww(), profile: profile(), personalized: true }, rules);
    expect(list[0].item).toEqual({ key: 'packing.waterLiters', params: { liters: 1.25 } });
  });
  it('mindestens 0,5 l Wasser', () => {
    const list = packingList({ totalMinutes: 20, weather: ww(), profile: profile(), personalized: true }, rules);
    expect(list[0].item.params?.liters).toBe(0.5);
  });
  it('Powerbank und Rettungsdecke sind immer dabei', () => {
    for (const personalized of [true, false]) {
      const k = keys(packingList({ totalMinutes: 60, weather: null, profile: profile(), personalized }, rules));
      expect(k).toEqual(expect.arrayContaining(['packing.powerbank', 'packing.rescueBlanket']));
    }
  });
  it('Sitzkissen nur bei needsSeating und nur in der persönlichen Liste', () => {
    const p = profile({ needsSeating: true });
    expect(keys(packingList({ totalMinutes: 60, weather: ww(), profile: p, personalized: true }, rules))).toContain('packing.seatCushion');
    expect(keys(packingList({ totalMinutes: 60, weather: ww(), profile: p, personalized: false }, rules))).not.toContain('packing.seatCushion');
  });
  it('Medikamente nur allgemein, ohne Namen', () => {
    const list = packingList({ totalMinutes: 60, weather: ww(), profile: profile(), personalized: true }, rules);
    const med = list.find((i) => i.item.key === 'packing.ownMedication');
    expect(med).toBeDefined();
    expect(med!.item.params).toBeUndefined();
  });
  it('Regenjacke bei unbekanntem Wetter oder Regenrisiko, warme Schicht bei Kühle', () => {
    expect(keys(packingList({ totalMinutes: 60, weather: null, profile: profile(), personalized: true }, rules))).toContain('packing.rainJacket');
    const k = keys(packingList({ totalMinutes: 60, weather: ww({ maxPrecipitation: 40, minTempC: 8 }), profile: profile(), personalized: true }, rules));
    expect(k).toEqual(expect.arrayContaining(['packing.rainJacket', 'packing.warmLayer']));
  });
  it('jeder Eintrag hat eine "weil …"-Begründung', () => {
    const list = packingList({ totalMinutes: 120, weather: ww({ maxTempC: 26 }), profile: profile({ needsSeating: true }), personalized: true }, rules);
    for (const i of list) expect(i.because.key).toMatch(/^packing\.because\./);
  });
});
