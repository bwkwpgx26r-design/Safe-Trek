// Koordinaten für den Notruf: groß lesbar und Ziffer für Ziffer vorlesbar.

const DIGIT = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];

/** "47,77150° N" */
export function formatCoordinate(value: number, axis: 'lat' | 'lon', decimals = 5): string {
  const dir = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : (value >= 0 ? 'O' : 'W');
  return `${Math.abs(value).toFixed(decimals).replace('.', ',')}° ${dir}`;
}

/** "siebenundvierzig Komma sieben sieben eins fünf null Grad Nord" – Nachkommastellen einzeln, wie am Telefon üblich. */
export function readAloud(value: number, axis: 'lat' | 'lon', decimals = 5): string {
  const [int, frac] = Math.abs(value).toFixed(decimals).split('.');
  const dir = axis === 'lat' ? (value >= 0 ? 'Nord' : 'Süd') : (value >= 0 ? 'Ost' : 'West');
  return `${numberWords(Number(int))} Komma ${frac.split('').map((d) => DIGIT[Number(d)]).join(' ')} Grad ${dir}`;
}

const ONES = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];
const TEENS = ['zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
const TENS = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];

/** Zahlwort für 0–180. */
export function numberWords(n: number): string {
  if (n === 0) return 'null';
  if (n >= 100) return 'hundert' + (n % 100 ? numberWords(n % 100) : '');
  if (n === 1) return 'eins';
  if (n < 10) return ONES[n];
  if (n < 20) return TEENS[n - 10];
  const o = n % 10, ten = TENS[Math.floor(n / 10)];
  return o ? `${ONES[o]}und${ten}` : ten;
}
