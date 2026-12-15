import type { UserProfile } from '../domain/types';

type Key = Exclude<keyof UserProfile, 'emergencyContacts'>;

export interface Option { value: number | boolean | string; labelKey: string; params?: Record<string, number> }
export interface Question { key: Key; options: Option[] }

const unit = (key: Key, values: number[]): Question => ({
  key, options: values.map((v) => ({ value: v, labelKey: `profileQ.${key}.unit`, params: { value: v } })),
});
const yesNo = (key: Key): Question => ({ key, options: [{ value: true, labelKey: 'profileQ.yes' }, { value: false, labelKey: 'profileQ.no' }] });
const labeled = (key: Key, values: number[]): Question => ({ key, options: values.map((v) => ({ value: v, labelKey: `profileQ.${key}.o${v}` })) });

/** Reihenfolge der Onboarding-Fragen. Jede Frage hat zusätzlich "Weiß ich nicht". */
export const QUESTIONS: Question[] = [
  unit('comfortWalkMinutes', [30, 45, 60, 90, 120, 180]),
  unit('maxAscentMeters', [50, 100, 200, 400]),
  labeled('maxInclinePercent', [5, 10, 15, 20]),
  unit('pauseEveryMinutes', [15, 30, 45, 60]),
  unit('pauseDurationMinutes', [5, 10, 15, 20]),
  yesNo('needsSeating'),
  yesNo('needsToilet'),
  labeled('heatSensitivity', [1, 2, 3]),
  labeled('exitDistancePreference', [1, 2, 3]),
  { key: 'companionMode', options: [{ value: 'alone', labelKey: 'profileQ.companionMode.alone' }, { value: 'accompanied', labelKey: 'profileQ.companionMode.accompanied' }] },
];
