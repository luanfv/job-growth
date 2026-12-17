export const BRAZILIAN_DATE_PATTERN = '^\\d{2}/\\d{2}/\\d{4}$';

export function formatBrazilianDate(date: string): string {
  return date.split('-').reverse().join('/');
}
