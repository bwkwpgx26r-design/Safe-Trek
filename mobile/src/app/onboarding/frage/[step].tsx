import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { saveProfile } from '../../../data/repos/profileRepo';
import type { UserProfile } from '../../../domain/types';
import { QUESTIONS } from '../../../features/profileQuestions';
import { useSession } from '../../../state/session';
import { Body, Button, Choice, Gap, Screen, Title } from '../../../ui/components';

/** Eine Frage pro Screen. Auswahl speichert und geht direkt weiter. */
export default function Frage() {
  const { t } = useTranslation();
  const { step } = useLocalSearchParams<{ step: string }>();
  const i = Math.max(0, Math.min(QUESTIONS.length - 1, Number(step) || 0));
  const q = QUESTIONS[i];
  const { draftProfile, setDraftProfile } = useSession();
  const current = draftProfile[q.key];

  async function answer(value: UserProfile[typeof q.key]) {
    const next = { ...draftProfile, [q.key]: value } as UserProfile;
    setDraftProfile(next);
    if (i + 1 < QUESTIONS.length) router.push(`/onboarding/frage/${i + 1}`);
    else {
      await saveProfile(next);
      router.replace('/heute');
    }
  }

  return (
    <Screen>
      <Body muted>{t('profileQ.progress', { current: i + 1, total: QUESTIONS.length })}</Body>
      <Title>{t(`profileQ.${q.key}.title`)}</Title>
      <Body muted>{t(`profileQ.${q.key}.example`)}</Body>
      {q.options.map((o) => (
        <Choice
          key={String(o.value)}
          label={t(o.labelKey, o.params ?? {})}
          selected={current === o.value}
          onPress={() => answer(o.value as never)}
        />
      ))}
      <Choice label={t('profileQ.unknown')} detail={t('profileQ.unknownHint')} selected={false} onPress={() => answer(null as never)} />
      <Gap />
      {i > 0 && <Button label={t('nav.back')} variant="secondary" onPress={() => router.back()} />}
    </Screen>
  );
}
