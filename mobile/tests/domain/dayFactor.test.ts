import { defaultRules as rules } from '../../src/config/rules';
import { computeDayFactor } from '../../src/domain/dayFactor';

describe('Tagesfaktor', () => {
  it('ergibt 1,0 bei bestem Tag', () => {
    expect(computeDayFactor({ energy: 5, bodyFeeling: 5, confidence: 5, preferShorter: false }, rules)).toBe(1);
  });
  it('ergibt 0,4 bei schwächstem Tag', () => {
    expect(computeDayFactor({ energy: 1, bodyFeeling: 1, confidence: 1, preferShorter: false }, rules)).toBe(0.4);
  });
  it('liegt bei mittleren Antworten bei 0,7', () => {
    expect(computeDayFactor({ energy: 3, bodyFeeling: 3, confidence: 3, preferShorter: false }, rules)).toBe(0.7);
  });
  it('"Heute lieber kürzer" senkt den Faktor', () => {
    const a = computeDayFactor({ energy: 5, bodyFeeling: 5, confidence: 5, preferShorter: false }, rules);
    const b = computeDayFactor({ energy: 5, bodyFeeling: 5, confidence: 5, preferShorter: true }, rules);
    expect(b).toBeCloseTo(a * 0.8);
  });
  it('fällt nie unter 0,4, auch mit "lieber kürzer"', () => {
    expect(computeDayFactor({ energy: 1, bodyFeeling: 1, confidence: 1, preferShorter: true }, rules)).toBe(0.4);
  });
  it('eine sehr niedrige Antwort zählt stärker als im reinen Mittelwert', () => {
    const f = computeDayFactor({ energy: 5, bodyFeeling: 5, confidence: 1, preferShorter: false }, rules);
    const meanOnly = 0.4 + ((11 / 3 - 1) / 4) * 0.6;
    expect(f).toBeLessThan(meanOnly);
    expect(f).toBeGreaterThanOrEqual(0.4);
  });
});
