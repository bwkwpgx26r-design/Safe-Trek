import { defaultRules, parseRuleConfig } from '../../src/config/rules';
import raw from '../../src/config/rules.v1.json';
import { recommend } from '../../src/domain/recommend';
import { baseInput, route, tour, weather } from './fixtures';

describe('Regel-Konfiguration', () => {
  it('die mitgelieferte Konfiguration ist gültig und versioniert', () => {
    expect(defaultRules.version).toMatch(/^\d+\.\d+\.\d+$/);
  });
  it('lehnt Varianten mit A < B ab', () => {
    expect(() => parseRuleConfig({ ...raw, variants: { ...raw.variants, A: 0.5, B: 0.7 } })).toThrow();
  });
  it('lehnt fehlende Abschnitte ab', () => {
    const { weather: _w, ...rest } = raw;
    expect(() => parseRuleConfig(rest)).toThrow();
  });
  it('Schwellenwerte wirken ohne Codeänderung (Gewitter-Schwelle aus der Konfiguration)', () => {
    const input = baseInput({ tours: [tour('t1', [route({ minutes: 60, exposed: true })])], weather: weather({ thunder: 40 }) });
    expect(recommend(input, defaultRules).variants.A).toBeUndefined();
    const relaxed = parseRuleConfig({ ...raw, weather: { ...raw.weather, thunderProbabilityPercent: 50 } });
    expect(recommend(input, relaxed).variants.A).toBeDefined();
  });
});
