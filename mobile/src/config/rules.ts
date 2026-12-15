import { z } from 'zod';
import rulesV1 from './rules.v1.json';

const level3 = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const hhmm = z.string().regex(/^\d{2}:\d{2}$/);

export const RuleConfigSchema = z.object({
  version: z.string(),
  dayFactor: z.object({
    min: z.number().min(0).max(1),
    max: z.number().min(0).max(1),
    weightMean: z.number().min(0),
    weightMinimum: z.number().min(0),
    preferShorterMultiplier: z.number().min(0).max(1),
  }),
  profileDefaults: z.object({
    comfortWalkMinutes: z.number().positive(),
    maxAscentMeters: z.number().min(0),
    maxInclinePercent: z.number().min(0),
    pauseEveryMinutes: z.number().positive(),
    pauseDurationMinutes: z.number().min(0),
    needsSeating: z.boolean(),
    needsToilet: z.boolean(),
    heatSensitivity: level3,
    exitDistancePreference: level3,
    companionMode: z.enum(['alone', 'accompanied']),
  }),
  variants: z.object({
    A: z.number().positive().max(1),
    B: z.number().positive().max(1),
    C: z.number().positive().max(1),
    allowNatureSpotForC: z.boolean(),
  }),
  exitDistanceMinutes: z.object({ '1': z.number().positive(), '2': z.number().positive(), '3': z.number().positive() }),
  weather: z.object({
    thunderProbabilityPercent: z.number().min(0).max(100),
    heatTemperatureC: z.number(),
    heatTemperatureSensitiveC: z.number(),
    gustKmh: z.number().positive(),
    maxAgeMinutes: z.number().positive(),
    heatSuggestedLatestStart: hhmm,
  }),
  timing: z.object({
    sunsetBufferMinutes: z.number().min(0),
    turnaroundSlackMinutes: z.number().min(0),
    midwayCheck: z.boolean(),
  }),
  tourData: z.object({ maxAgeDays: z.number().positive() }),
  ranking: z.object({
    fitWeight: z.number(),
    shadeWeightWhenHot: z.number(),
    seatingWeight: z.number(),
    toiletWeight: z.number(),
    staleDataPenalty: z.number(),
    benchesPerHourForSeating: z.number().min(0),
  }),
  packing: z.object({
    waterLitersPerHour: z.number().positive(),
    waterMinimumLiters: z.number().min(0),
    waterRoundingLiters: z.number().positive(),
    snackFromMinutes: z.number().min(0),
    rainFromPrecipitationPercent: z.number().min(0).max(100),
    warmLayerBelowC: z.number(),
    sunProtectionFromC: z.number(),
  }),
});

export type RuleConfig = z.infer<typeof RuleConfigSchema>;

/** Validiert eine Regel-Konfiguration. `_kommentar`-Felder werden entfernt. Wirft bei ungültigen Werten. */
export function parseRuleConfig(raw: unknown): RuleConfig {
  const cfg = RuleConfigSchema.parse(raw);
  const v = cfg.variants;
  if (!(v.A >= v.B && v.B >= v.C)) throw new Error('rules: variants must satisfy A >= B >= C');
  if (cfg.dayFactor.min > cfg.dayFactor.max) throw new Error('rules: dayFactor.min > max');
  return cfg;
}

export const defaultRules: RuleConfig = parseRuleConfig(rulesV1);
