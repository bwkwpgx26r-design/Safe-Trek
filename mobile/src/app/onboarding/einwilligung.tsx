import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { grantProfileConsent } from '../../data/repos/consentRepo';
import { Body, Button, Choice, Note, Screen, Title } from '../../ui/components';

/** Eigener Einwilligungs-Screen (Art. 9 DSGVO), nicht vorausgewählt, getrennt von AGB. */
export default function Einwilligung() {
  const { t } = useTranslation();
  const [checked, setChecked] = useState(false);
  const [declined, setDeclined] = useState(false);

  if (declined) {
    return (
      <Screen>
        <Title>{t('consent.declinedTitle')}</Title>
        <Body>{t('consent.declinedBody')}</Body>
        <Button label={t('nav.emergency')} variant="emergency" onPress={() => router.push('/notfall')} />
        <Button label={t('consent.changeMind')} variant="secondary" onPress={() => setDeclined(false)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>{t('consent.title')}</Title>
      <Body>{t('consent.body')}</Body>
      <Note>{t('consent.revoke')}</Note>
      <Choice role="checkbox" label={t('consent.checkbox')} selected={checked} onPress={() => setChecked(!checked)} />
      <Button
        label={t('consent.agree')}
        disabled={!checked}
        onPress={async () => {
          await grantProfileConsent();
          router.replace('/onboarding/frage/0');
        }}
      />
      <Button label={t('consent.decline')} variant="secondary" onPress={() => setDeclined(true)} />
    </Screen>
  );
}
