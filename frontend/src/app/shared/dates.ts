/** Serbian months as they read after a day: "30. decembra", while browsers give "decembar" */
export const MONTHS_OF = ['januara', 'februara', 'marta', 'aprila', 'maja', 'juna', 'jula', 'avgusta', 'septembra', 'oktobra', 'novembra', 'decembra'];

/** "30. decembra 2026." or "30 December 2026" */
export function writtenDay(d: Date, lang: 'sr' | 'en'): string {
  return lang === 'en'
    ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : `${d.getDate()}. ${MONTHS_OF[d.getMonth()]} ${d.getFullYear()}.`;
}
