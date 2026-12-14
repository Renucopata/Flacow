import { useState } from 'react';
import { meals, type Food, type FoodEntry } from '../../../shared/schemas.ts';
import { deleteEntry, saveEntry, useLibrary } from '../../lib/data.ts';
import { defaultGrams, describeAmount, mealNames, nutritionFor, per100, type Nutrition } from '../../lib/nutrition.ts';
import { formatNumber, typed } from '../../lib/units.ts';
import { uuid } from '../../lib/uuid.ts';
import { Button, Choice, inputClass } from '../../ui/controls.tsx';
import { NumberField } from '../../ui/number-field.tsx';
import { Sheet } from '../../ui/sheet.tsx';
import { toast, toastError } from '../../ui/toast.tsx';
import { NutritionFields, type Draft, toNutrition } from './nutrition-fields.tsx';

/** Saves and offers a way back. */
export function logFood(entry: FoodEntry) {
  saveEntry(entry).then(
    () => toast(`${entry.name}: agregado a ${mealNames[entry.meal].toLowerCase()}`, {
      label: 'Deshacer', run: () => void deleteEntry(entry).catch(toastError),
    }),
    toastError,
  );
}

/** How much of a food. Opens on the amount used last time. */
export function AmountSheet({ food, grams: initial, where, onClose }: {
  food: Food; grams?: number; where: Pick<FoodEntry, 'day' | 'meal'>; onClose: () => void;
}) {
  const [grams, setGrams] = useState<number | null>(initial ?? defaultGrams(food));
  return (
    <Sheet title={food.name} onClose={onClose}>
      <Amount food={food} nutrition={food} grams={grams} onChange={setGrams} />
      <Button
        className="mt-6 w-full" disabled={!grams}
        onClick={() => {
          logFood({ id: uuid(), ...where, foodId: food.id, name: food.name, grams: grams!, ...nutritionFor(food, grams!) });
          onClose();
        }}
      >
        Agregar a {mealNames[where.meal].toLowerCase()}
      </Button>
    </Sheet>
  );
}

/** Change or remove something already logged. */
export function EntrySheet({ entry, onClose }: { entry: FoodEntry; onClose: () => void }) {
  const food = useLibrary().foodById.get(entry.foodId ?? '');
  const [meal, setMeal] = useState(entry.meal);
  const [grams, setGrams] = useState(entry.grams);
  const [draft, setDraft] = useState<Draft>({ kcal: entry.kcal, protein: entry.protein, carbs: entry.carbs, fat: entry.fat });

  // The food may be gone, so the entry's own numbers are the source
  const base: Nutrition = food ?? (entry.grams ? per100(entry, entry.grams) : entry);
  const weighed = entry.grams !== null;

  const save = () => {
    const values = !weighed ? toNutrition(draft) : grams === entry.grams ? {} : nutritionFor(base, grams!);
    saveEntry({ ...entry, meal, grams, ...values }).catch(toastError);
    onClose();
  };

  return (
    <Sheet title={entry.name} onClose={onClose}>
      {weighed
        ? <Amount food={food} nutrition={base} grams={grams} onChange={setGrams} />
        : <NutritionFields value={draft} onChange={setDraft} />}
      <div className="mt-6"><MealChoice value={meal} onChange={setMeal} /></div>
      <div className="mt-6 flex gap-2">
        <Button look="danger" size="medium" onClick={() => { deleteEntry(entry).catch(toastError); onClose(); }}>Eliminar</Button>
        <Button size="medium" className="flex-1" disabled={weighed ? !grams : draft.kcal === null} onClick={save}>Guardar cambios</Button>
      </div>
    </Sheet>
  );
}

export const MealChoice = ({ value, onChange }: { value: FoodEntry['meal']; onChange: (meal: FoodEntry['meal']) => void }) => (
  <Choice label="Comida" hideLabel value={value} onChange={onChange} options={meals.map((m) => ({ value: m, label: mealNames[m] }))} />
);

function Amount({ food, nutrition, grams, onChange }: {
  food?: Food; nutrition: Nutrition; grams: number | null; onChange: (grams: number | null) => void;
}) {
  const serving = food?.servingGrams;
  const steps = serving ? [0.5, 1, 1.5, 2, 3].map((n) => n * serving) : [50, 100, 150, 200, 250];
  const now = nutritionFor(nutrition, grams ?? 0);
  return (
    <>
      <div className="flex items-center gap-3">
        <NumberField
          aria-label="Cantidad en gramos" value={grams} max={10000} onChange={onChange}
          className={`${inputClass} display min-h-16! flex-1 text-center text-3xl!`}
        />
        <span className="text-lg font-semibold">g</span>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-1.5">
        {steps.map((g) => (
          <button
            key={g} type="button" aria-pressed={g === grams} onClick={() => onChange(g)} aria-label={describeAmount(g, food)}
            className="min-h-12 rounded-full bg-muted font-semibold aria-pressed:bg-ink aria-pressed:text-surface"
          >
            {typed(serving ? g / serving : g)}
          </button>
        ))}
      </div>
      {serving && <p className="mt-2 text-[0.9375rem] text-ink-soft">1 {food.servingName} = {typed(serving)} g</p>}
      <dl className="mt-5 flex justify-between">
        {([['kcal', now.kcal, ''], ['Proteína', now.protein, ' g'], ['Carbos', now.carbs, ' g'], ['Grasa', now.fat, ' g']] as const).map(([label, value, unit]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="text-xl font-bold tabular-nums">{formatNumber(value, unit ? 1 : 0)}{unit}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
