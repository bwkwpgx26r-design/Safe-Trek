import { formatCoordinate, numberWords, readAloud } from '../../src/domain/coordinates';

describe('Koordinaten für den Notruf', () => {
  it('formatiert groß lesbar mit Komma und Himmelsrichtung', () => {
    expect(formatCoordinate(47.7715, 'lat')).toBe('47,77150° N');
    expect(formatCoordinate(11.315, 'lon')).toBe('11,31500° O');
  });
  it('liest Nachkommastellen Ziffer für Ziffer vor', () => {
    expect(readAloud(47.7715, 'lat')).toBe('siebenundvierzig Komma sieben sieben eins fünf null Grad Nord');
    expect(readAloud(11.0991, 'lon')).toBe('elf Komma null neun neun eins null Grad Ost');
  });
  it('Zahlwörter stimmen', () => {
    expect([1, 11, 20, 47, 100, 121].map(numberWords)).toEqual(['eins', 'elf', 'zwanzig', 'siebenundvierzig', 'hundert', 'hunderteinundzwanzig']);
  });
});
