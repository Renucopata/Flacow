import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Food, FoodEntry } from '../../../shared/schemas.ts';
import { useLibrary, useRecentFoods } from '../../lib/data.ts';
import { dayLabel, today } from '../../lib/days.ts';
import { defaultGrams, describeAmount, mealAt, nutritionFor, search } from '../../lib/nutrition.ts';
import { formatNumber } from '../../lib/units.ts';
import { uuid } from '../../lib/uuid.ts';
import { Button, IconButton, inputClass } from '../../ui/controls.tsx';
import { Loading, SectionTitle, SubScreen } from '../../ui/screen.tsx';
import { AmountSheet, logFood, MealChoice } from './entry-sheet.tsx';
import { FoodForm, QuickAdd } from './food-form.tsx';

type Row = { name: string; detail: string; kcal: number; add: () => void; open?: () => void };

export function AddFood() {
  const [params] = useSearchParams();
  const day = params.get('day') ?? today();
  const [meal, setMeal] = useState(() => mealAt(new Date().getHours()));
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<{ food: Food; grams?: number } | 'create' | 'quick' | null>(null);
  const { foods, foodById, ready } = useLibrary();
  const { data: recent = [] } = useRecentFoods();
  const where = { day, meal };
  const close = () => setSheet(null);

  const fromRecent = (e: FoodEntry): Row => {
    const food = foodById.get(e.foodId ?? '');
    return {
      name: e.name, kcal: e.kcal, detail: describeAmount(e.grams, food),
      add: () => logFood({ ...e, ...where, id: uuid() }),
      open: food && (() => setSheet({ food, grams: e.grams ?? undefined })),
    };
  };
  const fromFood = (food: Food): Row => {
    // Searching for something you often eat brings back your usual amount
    const grams = recent.find((e) => e.foodId === food.id)?.grams ?? defaultGrams(food);
    const values = nutritionFor(food, grams);
    return {
      name: food.name, kcal: values.kcal, detail: describeAmount(grams, food),
      add: () => logFood({ id: uuid(), ...where, foodId: food.id, name: food.name, grams, ...values }),
      open: () => setSheet({ food, grams }),
    };
  };

  const searching = query.trim() !== '';
  const results = searching ? search(foods, query).slice(0, 40) : [];

  return (
    <SubScreen title={day === today() ? 'Agregar comida' : `Agregar comida, ${dayLabel(day).toLowerCase()}`} back="/food">
      <MealChoice value={meal} onChange={setMeal} />
      <input
        type="search" aria-label="Buscar alimentos" placeholder="Buscar alimentos" enterKeyHint="search"
        value={query} onChange={(e) => setQuery(e.target.value)} className={`${inputClass} mt-4 min-h-14 text-lg`}
      />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button look="quiet" size="medium" onClick={() => setSheet('quick')}>Solo calorías</Button>
        <Button look="quiet" size="medium" onClick={() => setSheet('create')}>Crear alimento</Button>
      </div>

      {!ready && <Loading />}
      {searching ? (
        <>
          <ul className="mt-5 divide-y divide-line">{results.map((f) => <FoodRow key={f.id} {...fromFood(f)} />)}</ul>
          {ready && !results.length && (
            <p className="mt-2 text-ink-soft">No hay ningún alimento "{query.trim()}". Créalo una vez con los datos de su etiqueta y queda en tu lista.</p>
          )}
        </>
      ) : (
        <>
          {recent.length > 0 && (
            <>
              <SectionTitle>Recientes</SectionTitle>
              <ul className="divide-y divide-line">{recent.map((e) => <FoodRow key={e.id} {...fromRecent(e)} />)}</ul>
            </>
          )}
          {recent.length < 8 && ready && (
            <>
              <SectionTitle>Alimentos comunes</SectionTitle>
              <ul className="divide-y divide-line">
                {common.map((id) => foodById.get(id)).filter((f) => f !== undefined).map((f) => <FoodRow key={f.id} {...fromFood(f)} />)}
              </ul>
            </>
          )}
        </>
      )}

      {sheet === 'quick' && <QuickAdd where={where} onClose={close} />}
      {sheet === 'create' && <FoodForm name={query.trim()} onClose={close} onSaved={(food) => setSheet({ food })} />}
      {sheet && typeof sheet === 'object' && <AmountSheet food={sheet.food} grams={sheet.grams} where={where} onClose={close} />}
    </SubScreen>
  );
}

/** Shown until someone has recent foods of their own. Ids come from server/db/seed/foods.ts. */
const common = ['egg', 'chicken-breast', 'rice-white', 'oats', 'banana', 'yogurt-greek', 'whey-protein', 'bread-wholemeal', 'olive-oil', 'coffee-latte'];

function FoodRow({ name, detail, kcal, add, open }: Row) {
  const text = (
    <>
      <span className="block font-semibold">{name}</span>
      <span className="text-[0.9375rem] text-ink-soft">{detail && `${detail}, `}{formatNumber(kcal)} kcal</span>
    </>
  );
  return (
    <li className="flex min-h-16 items-center gap-2">
      {open ? <button type="button" onClick={open} className="min-h-16 min-w-0 flex-1 text-left">{text}</button> : <div className="min-w-0 flex-1">{text}</div>}
      <IconButton label={`Agregar ${name}`} className="bg-ink text-primary active:opacity-85" onClick={add}><Plus size={22} strokeWidth={2.5} /></IconButton>
    </li>
  );
}
