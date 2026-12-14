import { useId } from 'react';
import type { Nutrition } from '../../lib/nutrition.ts';
import { inputClass } from '../../ui/controls.tsx';
import { NumberField } from '../../ui/number-field.tsx';

export type Draft = { [K in keyof Nutrition]: number | null };
export const emptyDraft: Draft = { kcal: null, protein: null, carbs: null, fat: null };

export const toNutrition = (d: Draft): Nutrition => ({ kcal: d.kcal ?? 0, protein: d.protein ?? 0, carbs: d.carbs ?? 0, fat: d.fat ?? 0 });

const fields = [
  { key: 'kcal', label: 'Calorías (kcal)', max: 15000 },
  { key: 'protein', label: 'Proteína (g)', max: 1000 },
  { key: 'carbs', label: 'Carbos (g)', max: 2000 },
  { key: 'fat', label: 'Grasa (g)', max: 1000 },
] as const;

export function NutritionFields({ value, onChange, whole }: { value: Draft; onChange: (value: Draft) => void; whole?: boolean }) {
  const id = useId();
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-4">
      {fields.map(({ key, label, max }) => (
        <div key={key}>
          <label htmlFor={`${id}-${key}`} className="mb-1.5 block font-semibold">{label}</label>
          <NumberField
            id={`${id}-${key}`} value={value[key]} max={max} format={whole ? 'whole' : 'decimal'}
            onChange={(n) => onChange({ ...value, [key]: n })} className={`${inputClass} text-lg!`}
          />
        </div>
      ))}
    </div>
  );
}
