import { useColorScheme } from 'react-native';

// Ruhige Farben. Alle Text/Hintergrund-Paare erreichen mindestens 4,5:1 (siehe tests/ui/contrast.test.ts).
export const palettes = {
  light: {
    bg: '#F7F5F0',
    card: '#FFFFFF',
    text: '#1C2321',
    muted: '#4A5551',
    primary: '#1F5C4A',
    onPrimary: '#FFFFFF',
    border: '#8A9690',
    emergency: '#B3261E',
    onEmergency: '#FFFFFF',
    noteBg: '#FFF4D6',
    noteText: '#4A3B00',
  },
  dark: {
    bg: '#121614',
    card: '#1D2321',
    text: '#EEF2EF',
    muted: '#B8C2BD',
    primary: '#8FD1B8',
    onPrimary: '#0B241C',
    border: '#6E7A75',
    emergency: '#FFB4AB',
    onEmergency: '#5C0A05',
    noteBg: '#3A3118',
    noteText: '#FFE8A3',
  },
} as const;

export type Palette = { [K in keyof typeof palettes.light]: string };

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? palettes.dark : palettes.light;
}

/** Mindestgröße für Touch-Ziele (WCAG 2.2 / Briefing: 48 × 48 dp). */
export const TOUCH = 48;
export const SPACE = 16;
