/** Letter grids and time phrases for the Wordclock demo. The layout is made up, not the one of the real clock. */
type Word = [row: number, word: string];

export const grids = {
  de: ['ESLISTBFÜNF', 'ZEHNZWANZIG', 'VIERTELEDRW', 'NACHLEDVORM', 'HALBTZWÖLFA', 'EINSRSIEBEN', 'ZWEIDREIELF', 'VIERFÜNFMIK', 'SECHSBNEUNG', 'ACHTZEHNUHR'],
  en: ['ITKISEHALFA', 'TENQUARTERB', 'TWENTYFIVEL', 'PASTLEDTOMO', 'ONETWOTHREE', 'FOURFIVESIX', 'SEVENDEIGHT', 'NINERTWELVE', 'TENPELEVENS', 'OCLOCKNIGHT'],
} as const;

const hours: Record<'de' | 'en', Word[]> = {
  de: [[4, 'ZWÖLF'], [5, 'EINS'], [6, 'ZWEI'], [6, 'DREI'], [7, 'VIER'], [7, 'FÜNF'], [8, 'SECHS'], [5, 'SIEBEN'], [9, 'ACHT'], [8, 'NEUN'], [9, 'ZEHN'], [6, 'ELF']],
  en: [[7, 'TWELVE'], [4, 'ONE'], [4, 'TWO'], [4, 'THREE'], [5, 'FOUR'], [5, 'FIVE'], [5, 'SIX'], [6, 'SEVEN'], [6, 'EIGHT'], [7, 'NINE'], [8, 'TEN'], [8, 'ELEVEN']],
};
const de = { five: [0, 'FÜNF'], ten: [1, 'ZEHN'], quarter: [2, 'VIERTEL'], twenty: [1, 'ZWANZIG'], past: [3, 'NACH'], to: [3, 'VOR'], half: [4, 'HALB'] } satisfies Record<string, Word>;
const en = { five: [2, 'FIVE'], ten: [1, 'TEN'], quarter: [1, 'QUARTER'], twenty: [2, 'TWENTY'], past: [3, 'PAST'], to: [3, 'TO'], half: [0, 'HALF'] } satisfies Record<string, Word>;

// Index = minutes / 5
const phrases: Record<'de' | 'en', Word[][]> = {
  de: [[], [de.five, de.past], [de.ten, de.past], [de.quarter, de.past], [de.twenty, de.past], [de.five, de.to, de.half], [de.half], [de.five, de.past, de.half], [de.twenty, de.to], [de.quarter, de.to], [de.ten, de.to], [de.five, de.to]],
  en: [[], [en.five, en.past], [en.ten, en.past], [en.quarter, en.past], [en.twenty, en.past], [en.twenty, en.five, en.past], [en.half, en.past], [en.twenty, en.five, en.to], [en.twenty, en.to], [en.quarter, en.to], [en.ten, en.to], [en.five, en.to]],
};

/** Words to light up, in reading order. Times are rounded down to five minutes. */
export function wordsAt(lang: 'de' | 'en', minutes: number): Word[] {
  const h = Math.floor(minutes / 60), slot = Math.floor((minutes % 60) / 5);
  const next = slot >= (lang === 'de' ? 5 : 7);
  let hour = hours[lang][(h + (next ? 1 : 0)) % 12];
  if (lang === 'de' && slot === 0 && hour[1] === 'EINS') hour = [5, 'EIN']; // "ein Uhr", but "fünf nach eins"
  const start: Word[] = lang === 'de' ? [[0, 'ES'], [0, 'IST']] : [[0, 'IT'], [0, 'IS']];
  const end: Word[] = slot === 0 ? [[9, lang === 'de' ? 'UHR' : 'OCLOCK']] : [];
  return [...start, ...phrases[lang][slot], hour, ...end];
}

/** Indexes of the lit letters, counted row by row. */
export function cellsAt(lang: 'de' | 'en', minutes: number): number[] {
  return wordsAt(lang, minutes).flatMap(([row, word]) => {
    const line = grids[lang][row], at = line.indexOf(word);
    if (at < 0) throw new Error(`"${word}" missing in row ${row}`);
    return Array.from(word, (_, i) => row * line.length + at + i);
  });
}
