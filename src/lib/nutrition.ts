import type { Food, FoodEntry, Meal } from '../../shared/schemas.ts';
import { typed } from './units.ts';

export type Nutrition = Pick<FoodEntry, 'kcal' | 'protein' | 'carbs' | 'fat'>;

export const mealNames: Record<Meal, string> = { breakfast: 'Desayuno', lunch: 'Almuerzo', dinner: 'Cena', snack: 'Snacks' };

/** The meal someone is most likely logging at this hour. */
export const mealAt = (hour: number): Meal =>
  hour >= 4 && hour < 11 ? 'breakfast' : hour >= 12 && hour < 16 ? 'lunch' : hour >= 19 && hour < 24 ? 'dinner' : 'snack';

const round1 = (n: number) => Math.round(n * 10) / 10;

export const nutritionFor = (per100: Nutrition, grams: number): Nutrition => ({
  kcal: Math.round((per100.kcal * grams) / 100),
  protein: round1((per100.protein * grams) / 100),
  carbs: round1((per100.carbs * grams) / 100),
  fat: round1((per100.fat * grams) / 100),
});

/** Food labels give values for any amount. Everything is stored per 100 g. */
export const per100 = (label: Nutrition, grams: number): Nutrition => ({
  kcal: (label.kcal * 100) / grams,
  protein: (label.protein * 100) / grams,
  carbs: (label.carbs * 100) / grams,
  fat: (label.fat * 100) / grams,
});

export const sum = (items: Nutrition[]): Nutrition =>
  items.reduce<Nutrition>((t, n) => ({
    kcal: t.kcal + n.kcal, protein: t.protein + n.protein, carbs: t.carbs + n.carbs, fat: t.fat + n.fat,
  }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });

export const defaultGrams = (food: Pick<Food, 'servingGrams'>) => food.servingGrams ?? 100;

/** Plurals differ for every food, so two slices read "2 × rebanada, 60 g". */
export function describeAmount(grams: number | null, food?: Pick<Food, 'servingName' | 'servingGrams'>): string {
  if (grams === null) return '';
  const weight = `${typed(round1(grams))} g`;
  if (!food?.servingName || !food.servingGrams) return weight;
  const servings = grams / food.servingGrams;
  // Only when it is a whole or half serving
  if (Math.abs(servings * 2 - Math.round(servings * 2)) > 0.01 || servings < 0.4) return weight;
  const rounded = Math.round(servings * 2) / 2;
  return rounded === 1 ? `1 ${food.servingName}, ${weight}` : `${typed(rounded)} × ${food.servingName}, ${weight}`;
}

/**
 * Splits the calories eaten between protein, carbs and fat, so the parts always add up to the total.
 * Calories that no macro explains (alcohol, entries without macros) land in `other`.
 */
export function kcalShares(total: Nutrition): { protein: number; carbs: number; fat: number; other: number } {
  const raw = { protein: total.protein * 4, carbs: total.carbs * 4, fat: total.fat * 9 };
  const explained = raw.protein + raw.carbs + raw.fat;
  // Labels are rounded, so a small difference either way is noise
  const matches = explained > 0 && explained >= total.kcal * 0.95;
  const scale = matches ? total.kcal / explained : 1;
  return {
    protein: raw.protein * scale, carbs: raw.carbs * scale, fat: raw.fat * scale,
    other: matches ? 0 : total.kcal - explained,
  };
}

/** Every word must appear, in any order, ignoring accents and case. Names that start with the search come first. */
export function search<T extends { name: string }>(items: T[], query: string): T[] {
  const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const q = plain(query).trim();
  if (!q) return items;
  const words = q.split(/[\s-]+/);
  return items
    .map((item) => ({ item, name: plain(item.name) }))
    .filter(({ name }) => words.every((w) => name.includes(w)))
    .sort((a, b) => Number(b.name.startsWith(q)) - Number(a.name.startsWith(q)) || a.name.length - b.name.length)
    .map(({ item }) => item);
}
