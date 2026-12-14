// Latin American Spanish: the week reads L M M J V S D
const LOCALE = 'es-419';

/** Calendar days as "2026-01-31", always in the phone's own time zone. */

export function toDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const today = () => toDay(new Date());

/** Noon, so a clock change can never push the date to a neighbouring day. */
const fromDay = (day: string) => new Date(`${day}T12:00:00`);

export function addDays(day: string, amount: number): string {
  const date = fromDay(day);
  date.setDate(date.getDate() + amount);
  return toDay(date);
}

/** The seven days of the week that contains this day, Monday first. */
export function weekOf(day: string): string[] {
  const monday = addDays(day, -((fromDay(day).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function dayLabel(day: string): string {
  const now = today();
  if (day === now) return 'Hoy';
  if (day === addDays(now, -1)) return 'Ayer';
  if (day === addDays(now, 1)) return 'Mañana';
  const date = fromDay(day);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  const text = date.toLocaleDateString(LOCALE, {
    weekday: 'short', day: 'numeric', month: 'short', year: sameYear ? undefined : 'numeric',
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const weekdayLetter = (day: string) => fromDay(day).toLocaleDateString(LOCALE, { weekday: 'narrow' });
export const weekdayName = (day: string) => fromDay(day).toLocaleDateString(LOCALE, { weekday: 'long' });
