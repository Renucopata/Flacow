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
  if (day === now) return 'Today';
  if (day === addDays(now, -1)) return 'Yesterday';
  if (day === addDays(now, 1)) return 'Tomorrow';
  const date = fromDay(day);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: sameYear ? undefined : 'numeric',
  });
}

export const weekdayLetter = (day: string) => fromDay(day).toLocaleDateString('en-GB', { weekday: 'narrow' });
export const weekdayName = (day: string) => fromDay(day).toLocaleDateString('en-GB', { weekday: 'long' });
