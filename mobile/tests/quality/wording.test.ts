import de from '../../src/i18n/de/common.json';
import countries from '../../src/config/emergency.countries.json';

// Akzeptanzkriterium 4: Kein Text nennt eine Krankheit oder verspricht Sicherheit.
const FORBIDDEN = [
  /\bsicher\b/i, /\bsicherheit\b/i, /\bgarantiert?\b/i, /\bgarantie\b/i, /\bgesund\b/i, /\bgesundheit/i, /\btherapeutisch\b/i, /\btherapie\b/i,
  /\bdiagnose\b/i, /\bkrankheit\b/i, /\bsymptom/i, /\bmedikament(?!e, falls)/i, /\bherz/i, /\bdiabet/i, /\barthros/i, /\bdemenz/i, /\bkrebs/i,
  /\bparkinson/i, /\brheuma/i, /\bcopd\b/i, /\basthma/i, /\bschmerz/i,
];

function strings(o: unknown, path = ''): [string, string][] {
  if (typeof o === 'string') return [[path, o]];
  if (o && typeof o === 'object') return Object.entries(o).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}

describe('Wortwahl der App-Texte', () => {
  const all = [...strings(de), ...strings(countries)];
  it.each(FORBIDDEN.map((r) => [r.source, r]))('enthält nicht %s', (_src, re) => {
    const hits = all.filter(([, s]) => (re as RegExp).test(s)).map(([p]) => p);
    expect(hits).toEqual([]);
  });
});
