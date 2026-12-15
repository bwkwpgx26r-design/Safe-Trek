import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View, type AccessibilityState } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SPACE, TOUCH, useTheme } from './theme';

/** Bildschirm mit Notfall-Knopf oben. Inhalt scrollt, damit 200 % Schrift passt. */
export function Screen({ children, hideEmergency }: { children: ReactNode; hideEmergency?: boolean }) {
  const c = useTheme();
  const { t } = useTranslation();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom', 'left', 'right']}>
      {!hideEmergency && (
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('nav.emergency')}
            accessibilityHint={t('emergency.call112Hint')}
            onPress={() => router.push('/notfall')}
            style={({ pressed }) => [styles.emergencyPill, { backgroundColor: c.emergency, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={[styles.emergencyText, { color: c.onEmergency }]}>{t('nav.emergency')}</Text>
          </Pressable>
        </View>
      )}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const c = useTheme();
  return <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{children}</Text>;
}

export function Body({ children, muted }: { children: ReactNode; muted?: boolean }) {
  const c = useTheme();
  return <Text style={[styles.body, { color: muted ? c.muted : c.text }]}>{children}</Text>;
}

export function Note({ children }: { children: ReactNode }) {
  const c = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: c.noteBg }]}>
      <Text style={[styles.body, { color: c.noteText }]}>{children}</Text>
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  const c = useTheme();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>{children}</View>;
}

export function Button({ label, onPress, variant = 'primary', disabled, hint }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'emergency'; disabled?: boolean; hint?: string;
}) {
  const c = useTheme();
  const bg = variant === 'primary' ? c.primary : variant === 'emergency' ? c.emergency : 'transparent';
  const fg = variant === 'primary' ? c.onPrimary : variant === 'emergency' ? c.onEmergency : c.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: variant === 'secondary' ? c.primary : bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
      ]}
    >
      <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

/** Auswahl aus mehreren Antworten. Eine Entscheidung pro Screen. */
export function Choice({ label, detail, selected, onPress, role = 'radio' }: {
  label: string; detail?: string; selected: boolean; onPress: () => void; role?: 'radio' | 'checkbox';
}) {
  const c = useTheme();
  const state: AccessibilityState = role === 'radio' ? { selected } : { checked: selected };
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={state}
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      onPress={onPress}
      style={[styles.choice, { borderColor: selected ? c.primary : c.border, backgroundColor: c.card, borderWidth: selected ? 3 : 1 }]}
    >
      <View style={[styles.marker, { borderColor: c.primary, borderRadius: role === 'radio' ? 12 : 4, backgroundColor: selected ? c.primary : 'transparent' }]} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.body, { color: c.text }]}>{label}</Text>
        {detail ? <Text style={[styles.small, { color: c.muted }]}>{detail}</Text> : null}
      </View>
    </Pressable>
  );
}

export function Gap({ size = SPACE }: { size?: number }) {
  return <View style={{ height: size }} />;
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: SPACE, paddingTop: 8 },
  emergencyPill: { minHeight: TOUCH, minWidth: TOUCH * 2, paddingHorizontal: 20, borderRadius: TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  emergencyText: { fontSize: 17, fontWeight: '700' },
  content: { padding: SPACE * 1.25, gap: SPACE, paddingBottom: SPACE * 3 },
  title: { fontSize: 28, fontWeight: '700', lineHeight: 34 },
  body: { fontSize: 18, lineHeight: 26 },
  small: { fontSize: 15, lineHeight: 21, marginTop: 2 },
  note: { padding: SPACE, borderRadius: 12 },
  card: { padding: SPACE, borderRadius: 16, borderWidth: 1, gap: 8 },
  button: { minHeight: TOUCH + 8, borderRadius: 14, borderWidth: 2, paddingHorizontal: SPACE, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  choice: { minHeight: TOUCH + 8, borderRadius: 14, padding: SPACE, flexDirection: 'row', alignItems: 'center', gap: 12 },
  marker: { width: 24, height: 24, borderWidth: 2 },
});
