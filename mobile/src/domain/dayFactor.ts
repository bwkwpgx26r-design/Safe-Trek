import type { RuleConfig } from '../config/rules';
import type { DailyCheckInput } from './types';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Tagesfaktor 0,4–1,0 aus dem Tagescheck. */
export function computeDayFactor(c: DailyCheckInput, rules: RuleConfig): number {
  const { min, max, weightMean, weightMinimum, preferShorterMultiplier } = rules.dayFactor;
  const answers = [c.energy, c.bodyFeeling, c.confidence];
  const mean = answers.reduce((a, b) => a + b, 0) / answers.length;
  const lowest = Math.min(...answers);
  const blended = (mean * weightMean + lowest * weightMinimum) / (weightMean + weightMinimum);
  let factor = min + ((blended - 1) / 4) * (max - min);
  if (c.preferShorter) factor *= preferShorterMultiplier;
  return round2(Math.min(max, Math.max(min, factor)));
}
