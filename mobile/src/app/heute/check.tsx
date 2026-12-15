import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { defaultRules } from '../../config/rules';
import { saveDailyCheck } from '../../data/repos/dayRepo';
import { loadProfile } from '../../data/repos/profileRepo';
import { computeDayFactor } from '../../domain/dayFactor';
import { resolveProfile } from '../../domain/profile';
import type { DailyCheckInput, Scale5 } from '../../domain/types';
import { useSession } from '../../state/session';
import { Body, Button, Choice, Screen, Title } from '../../ui/components';

const SCALE_KEYS = ['energy', 'bodyFeeling', 'confidence'] as const;

/** Tagescheck: drei Fragen (1–5) und "Heute lieber kürzer", je eine Frage pro Screen. */
export default function Check() {
  const { t } = useTranslation();
  const { setCheck } = useSession();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<DailyCheckInput>>({});
  const [result, setResult] = useState<{ minutes: number; percent: number } | null>(null);

  async function finish(input: DailyCheckInput) {
    const factor = computeDayFactor(input, defaultRules);
    const id = await saveDailyCheck(input, factor, defaultRules.version);
    setCheck(input, id);
    const profile = await loadProfile();
    const comfort = profile ? resolveProfile(profile, defaultRules).comfortWalkMinutes : defaultRules.profileDefaults.comfortWalkMinutes;
    setResult({ minutes: Math.round(comfort * factor), percent: Math.round(factor * 100) });
  }

  if (result) {
    return (
      <Screen>
        <Title>{t('check.resultTitle')}</Title>
        <Body>{t('check.result', result)}</Body>
        <Button label={t('check.showSuggestions')} onPress={() => router.push('/heute/vorschlaege')} />
      </Screen>
    );
  }

  if (step < SCALE_KEYS.length) {
    const key = SCALE_KEYS[step];
    return (
      <Screen>
        <Title>{t(`check.${key}.title`)}</Title>
        {([1, 2, 3, 4, 5] as Scale5[]).map((v) => (
          <Choice
            key={v}
            label={t('check.scale', { value: v })}
            detail={v === 1 ? t(`check.${key}.low`) : v === 5 ? t(`check.${key}.high`) : undefined}
            selected={answers[key] === v}
            onPress={() => { setAnswers({ ...answers, [key]: v }); setStep(step + 1); }}
          />
        ))}
        {step > 0 && <Button label={t('nav.back')} variant="secondary" onPress={() => setStep(step - 1)} />}
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>{t('check.shorter.title')}</Title>
      {[true, false].map((v) => (
        <Choice
          key={String(v)}
          label={t(v ? 'check.shorter.yes' : 'check.shorter.no')}
          selected={answers.preferShorter === v}
          onPress={() => finish({ ...(answers as Omit<DailyCheckInput, 'preferShorter'>), preferShorter: v })}
        />
      ))}
      <Button label={t('nav.back')} variant="secondary" onPress={() => setStep(step - 1)} />
    </Screen>
  );
}
