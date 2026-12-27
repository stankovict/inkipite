/**
 * A name made easy to compare: lower case, no diacritics, đ as d.
 * "dorde" then finds "Đorđe" and "cas" finds "Čas" when you pick a name from a list.
 */
export function fold(text: string): string {
  return text.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
