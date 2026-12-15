import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import countries from '../config/emergency.countries.json';
import { formatCoordinate, readAloud } from '../domain/coordinates';
import { Body, Button, Card, Note, Screen, Title } from '../ui/components';
import { useTheme } from '../ui/theme';

type Loc = { lat: number; lon: number; accuracy: number | null };
type State = { kind: 'loading' } | { kind: 'denied' } | { kind: 'error' } | { kind: 'ok'; loc: Loc };

/**
 * Notfall: immer kostenlos, ohne Konto und offline nutzbar (Standort kommt vom GPS, nicht aus dem Netz).
 * Grenzen: Keine automatische Alarmierung. iOS erlaubt keine Anrufe/SMS ohne Nutzeraktion; siehe docs/PLATTFORM-GRENZEN.md.
 */
export default function Notfall() {
  const { t } = useTranslation();
  const c = useTheme();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const de = countries.DE; // TODO: Land aus Standort/Region bestimmen, sobald Regionen außerhalb DE dazukommen.

  const locate = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return setState({ kind: 'denied' });
      const last = await Location.getLastKnownPositionAsync();
      if (last) setState({ kind: 'ok', loc: { lat: last.coords.latitude, lon: last.coords.longitude, accuracy: last.coords.accuracy } });
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setState({ kind: 'ok', loc: { lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy } });
    } catch {
      setState((s) => (s.kind === 'ok' ? s : { kind: 'error' }));
    }
  }, []);

  useEffect(() => { void locate(); }, [locate]);

  return (
    <Screen hideEmergency>
      <Title>{t('emergency.title')}</Title>
      <Button label={t('emergency.call112')} variant="emergency" hint={t('emergency.call112Hint')} onPress={() => Linking.openURL(`tel:${de.general}`)} />
      <Body muted>{t('emergency.call112Hint')}</Body>

      <Card>
        <Body muted>{t('emergency.location')}</Body>
        {state.kind === 'loading' && <Body>{t('emergency.locating')}</Body>}
        {state.kind === 'denied' && <Body>{t('emergency.locationDenied')}</Body>}
        {state.kind === 'error' && <Body>{t('emergency.locationError')}</Body>}
        {state.kind === 'ok' && (
          <View accessible accessibilityLabel={`${readAloud(state.loc.lat, 'lat')}. ${readAloud(state.loc.lon, 'lon')}`}>
            <Text style={[styles.coord, { color: c.text }]}>{t('emergency.latitude')}: {formatCoordinate(state.loc.lat, 'lat')}</Text>
            <Text style={[styles.coord, { color: c.text }]}>{t('emergency.longitude')}: {formatCoordinate(state.loc.lon, 'lon')}</Text>
            {state.loc.accuracy !== null && <Body muted>{t('emergency.accuracy', { meters: Math.round(state.loc.accuracy) })}</Body>}
            <Body muted>{t('emergency.readAloud')}:</Body>
            <Body>{readAloud(state.loc.lat, 'lat')}</Body>
            <Body>{readAloud(state.loc.lon, 'lon')}</Body>
          </View>
        )}
        <Button label={t('emergency.refresh')} variant="secondary" onPress={locate} />
      </Card>

      <Card>
        <Title>{t('emergency.wQuestions')}</Title>
        {(['where', 'what', 'howMany', 'which', 'wait'] as const).map((k) => <Body key={k}>• {t(`emergency.w.${k}`)}</Body>)}
      </Card>

      <Card>
        <Title>{t('emergency.mountainRescue')}</Title>
        <Body>{de.mountainRescue.note}</Body>
        <Button label={t('emergency.sosApp')} variant="secondary" onPress={() => Linking.openURL(Platform.OS === 'ios' ? countries.sosEuAlp.ios : countries.sosEuAlp.android)} />
        <Body muted>{t('emergency.sosAppHint')}</Body>
      </Card>

      <Card>
        <Title>{t('emergency.firstSteps')}</Title>
        {(['warm', 'stay', 'visible', 'battery'] as const).map((k) => <Body key={k}>• {t(`emergency.steps.${k}`)}</Body>)}
      </Card>

      <Note>{t('emergency.notReplace')}</Note>
    </Screen>
  );
}

const styles = StyleSheet.create({ coord: { fontSize: 26, fontWeight: '700', lineHeight: 34, marginVertical: 2 } });
