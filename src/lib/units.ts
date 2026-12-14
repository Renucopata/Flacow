import type { Exercise, Profile } from '../../shared/schemas.ts';

export type Units = Pick<Profile, 'weightUnit' | 'distanceUnit'>;

const KG_PER_LB = 0.45359237;
const METRES = { km: 1000, mi: 1609.344, m: 1 } as const;

const round = (n: number, decimals: number) => Math.round(n * 10 ** decimals) / 10 ** decimals;

/** 12345.5 → "12.345,5" */
export const formatNumber = (n: number, decimals = 0) =>
  new Intl.NumberFormat('es', { maximumFractionDigits: decimals }).format(n);

/** A number the way someone would type it: 62.5 → "62,5" */
export const typed = (n: number) => String(n).replace('.', ',');

export const kgToUnit = (kg: number, unit: Units['weightUnit']) => round(unit === 'kg' ? kg : kg / KG_PER_LB, 2);
export const unitToKg = (value: number, unit: Units['weightUnit']) => (unit === 'kg' ? value : value * KG_PER_LB);

export const distanceUnit = (exercise: Pick<Exercise, 'inMetres'>, units: Units) => (exercise.inMetres ? 'm' : units.distanceUnit);
export const metresToUnit = (metres: number, unit: keyof typeof METRES) => round(metres / METRES[unit], 2);
export const unitToMetres = (value: number, unit: keyof typeof METRES) => value * METRES[unit];

/** Accepts both "62.5" and "62,5". Anything that is not a number gives null. */
export function parseDecimal(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(clean) ? Number(clean) : null;
}

/** 95 → "1:35", 3725 → "1:02:05" */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** 4320 → "1 h 12 min" */
export function formatMinutes(seconds: number): string {
  const total = Math.max(0, Math.round(seconds / 60));
  const h = Math.floor(total / 60);
  if (!h) return `${total} min`;
  return total % 60 ? `${h} h ${total % 60} min` : `${h} h`;
}

/**
 * Number pads on phones have no colon, so times fill from the right like a microwave:
 * typing 2 5 3 0 reads 0:02, 0:25, 2:53, 25:30.
 */
export function typeDuration(text: string): string {
  const digits = text.replace(/\D/g, '').replace(/^0+/, '').slice(-6);
  if (!digits) return '';
  const padded = digits.padStart(3, '0');
  const parts = [padded.slice(0, -4), padded.slice(-4, -2), padded.slice(-2)].filter(Boolean);
  return parts.join(':');
}

export function parseDuration(text: string): number | null {
  if (!/\d/.test(text)) return null;
  return text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}
