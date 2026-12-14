import { useId, useState } from 'react';
import type { Food, FoodEntry } from '../../../shared/schemas.ts';
import { saveFood } from '../../lib/data.ts';
import { mealNames, per100 } from '../../lib/nutrition.ts';
import { uuid } from '../../lib/uuid.ts';
import { Button, ErrorText, inputClass, TextField } from '../../ui/controls.tsx';
import { NumberField } from '../../ui/number-field.tsx';
import { Sheet } from '../../ui/sheet.tsx';
import { logFood } from './entry-sheet.tsx';
import { emptyDraft, NutritionFields, toNutrition } from './nutrition-fields.tsx';

/** For a restaurant plate or anything else without a label. */
export function QuickAdd({ where, onClose }: { where: Pick<FoodEntry, 'day' | 'meal'>; onClose: () => void }) {
  const [name, setName] = useState('');
  const [draft, setDraft] = useState(emptyDraft);
  return (
    <Sheet title="Solo calorías" onClose={onClose}>
      <div className="grid gap-5">
        <NutritionFields value={draft} onChange={setDraft} />
        <TextField label="Nombre" placeholder="Opcional" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <Button
          disabled={draft.kcal === null}
          onClick={() => {
            logFood({ id: uuid(), ...where, foodId: null, name: name.trim() || 'Registro rápido', grams: null, ...toNutrition(draft) });
            onClose();
          }}
        >
          Agregar a {mealNames[where.meal].toLowerCase()}
        </Button>
      </div>
    </Sheet>
  );
}

/** Copy a food label once. The label may be for 100 g or for a serving. */
export function FoodForm({ name: initial, onClose, onSaved }: { name: string; onClose: () => void; onSaved: (food: Food) => void }) {
  const id = useId();
  const [name, setName] = useState(initial);
  const [grams, setGrams] = useState<number | null>(100);
  const [draft, setDraft] = useState(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const label = toNutrition(draft);
    const food = {
      id: uuid(), name: name.trim(), ...per100(label, grams!),
      servingName: grams === 100 ? null : 'porción', servingGrams: grams === 100 ? null : grams,
    };
    if (food.kcal > 950) {
      setError(`Son ${Math.round(food.kcal)} kcal por 100 g, más que la grasa pura. Revisa los gramos.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await saveFood(food);
      onSaved({ ...food, custom: true });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Sheet title="Crear alimento" onClose={onClose}>
      <div className="grid gap-5">
        <TextField label="Nombre" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <div>
          <label htmlFor={id} className="mb-1.5 block font-semibold">¿Para cuántos gramos son los datos de la etiqueta?</label>
          <NumberField id={id} value={grams} max={5000} onChange={setGrams} className={`${inputClass} text-lg!`} />
        </div>
        <NutritionFields value={draft} onChange={setDraft} />
        {error && <ErrorText>{error}</ErrorText>}
        <Button disabled={busy || !name.trim() || !grams || draft.kcal === null} onClick={() => void save()}>Guardar alimento</Button>
      </div>
    </Sheet>
  );
}
