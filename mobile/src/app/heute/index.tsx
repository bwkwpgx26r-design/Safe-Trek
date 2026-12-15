import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Body, Button, Screen, Title } from '../../ui/components';

export default function Heute() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Title>{t('home.title')}</Title>
      <Body>{t('home.greeting')}</Body>
      <Button label={t('home.startCheck')} onPress={() => router.push('/heute/check')} />
      <Button label={t('home.editProfile')} variant="secondary" onPress={() => router.push('/onboarding/frage/0')} />
    </Screen>
  );
}
