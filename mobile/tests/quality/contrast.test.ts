import { palettes } from '../../src/ui/theme';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe.each(Object.entries(palettes))('Kontrast %s (WCAG AA ≥ 4,5:1)', (_name, p) => {
  it.each([
    ['text/bg', p.text, p.bg], ['muted/bg', p.muted, p.bg], ['text/card', p.text, p.card], ['muted/card', p.muted, p.card],
    ['onPrimary/primary', p.onPrimary, p.primary], ['primary/bg', p.primary, p.bg], ['primary/card', p.primary, p.card],
    ['onEmergency/emergency', p.onEmergency, p.emergency], ['noteText/noteBg', p.noteText, p.noteBg],
  ])('%s', (_l, fg, bg) => expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5));
});
