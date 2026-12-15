import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Body, Button, Note, Screen, Title } from '../../ui/components';

export default function Willkommen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Title>{t('welcome.title')}</Title>
      <Body>{t('welcome.body')}</Body>
      <Note>{t('welcome.notEmergency')}</Note>
      <Body muted>{t('welcome.notMedical')}</Body>
      <Button label={t('welcome.start')} onPress={() => router.push('/onboarding/einwilligung')} />
    </Screen>
  );
}
