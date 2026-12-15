import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { hasProfileConsent } from '../data/repos/consentRepo';
import { loadProfile } from '../data/repos/profileRepo';

type Target = '/onboarding/willkommen' | '/onboarding/frage/0' | '/heute';

export default function Index() {
  const [target, setTarget] = useState<Target | null>(null);
  useEffect(() => {
    (async () => {
      try {
        if (!(await hasProfileConsent())) return setTarget('/onboarding/willkommen');
        setTarget((await loadProfile()) ? '/heute' : '/onboarding/frage/0');
      } catch {
        setTarget('/onboarding/willkommen');
      }
    })();
  }, []);
  if (!target) return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator /></View>;
  return <Redirect href={target} />;
}
