import type { RuleConfig } from '../config/rules';
import type { WeatherHour, WeatherSnapshot } from './types';

export interface WindowWeather {
  hasData: boolean;
  maxThunder: number | null;
  maxTempC: number | null;
  minTempC: number | null;
  maxGustKmh: number | null;
  maxPrecipitation: number | null;
}

const HOUR = 3_600_000;

/** Wetterstunden, die das Zeitfenster [from, to] berühren. */
export function hoursInWindow(w: WeatherSnapshot, from: Date, to: Date): WeatherHour[] {
  return w.hours.filter((h) => {
    const t = new Date(h.time).getTime();
    return t + HOUR > from.getTime() && t <= to.getTime();
  });
}

function maxOf(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => typeof x === 'number');
  return v.length ? Math.max(...v) : null;
}
function minOf(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => typeof x === 'number');
  return v.length ? Math.min(...v) : null;
}

export function summarizeWindow(w: WeatherSnapshot | null, from: Date, to: Date): WindowWeather {
  const hours = w ? hoursInWindow(w, from, to) : [];
  return {
    hasData: hours.length > 0,
    maxThunder: maxOf(hours.map((h) => h.thunderProbability)),
    maxTempC: maxOf(hours.map((h) => h.temperatureC)),
    minTempC: minOf(hours.map((h) => h.temperatureC)),
    maxGustKmh: maxOf(hours.map((h) => h.gustKmh)),
    maxPrecipitation: maxOf(hours.map((h) => h.precipitationProbability)),
  };
}

export const heatThreshold = (heatSensitivity: 1 | 2 | 3, rules: RuleConfig) =>
  heatSensitivity === 3 ? rules.weather.heatTemperatureSensitiveC : rules.weather.heatTemperatureC;

export interface WeatherFlags { thunder: boolean; hot: boolean; windy: boolean }

export function weatherFlags(ww: WindowWeather, heatSensitivity: 1 | 2 | 3, rules: RuleConfig): WeatherFlags {
  return {
    thunder: ww.maxThunder !== null && ww.maxThunder >= rules.weather.thunderProbabilityPercent,
    hot: ww.maxTempC !== null && ww.maxTempC >= heatThreshold(heatSensitivity, rules),
    windy: ww.maxGustKmh !== null && ww.maxGustKmh >= rules.weather.gustKmh,
  };
}
