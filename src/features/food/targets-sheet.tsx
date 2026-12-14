import { useState } from 'react';
import { saveProfile, useProfile } from '../../lib/data.ts';
import { formatNumber } from '../../lib/units.ts';
import { Button } from '../../ui/controls.tsx';
import { Sheet } from '../../ui/sheet.tsx';
import { toast, toastError } from '../../ui/toast.tsx';
import { NutritionFields, toNutrition, type Draft } from './nutrition-fields.tsx';

export function TargetsSheet({ onClose }: { onClose: () => void }) {
  const profile = useProfile();
  const [draft, setDraft] = useState<Draft>({
    kcal: profile.kcalTarget, protein: profile.proteinTarget, carbs: profile.carbsTarget, fat: profile.fatTarget,
  });
  const [busy, setBusy] = useState(false);

  const { protein, carbs, fat } = toNutrition(draft);
  const fromMacros = protein * 4 + carbs * 4 + fat * 9;
  const allMacros = draft.protein !== null && draft.carbs !== null && draft.fat !== null;
  const tooLow = draft.kcal !== null && draft.kcal < 500;

  async function save() {
    setBusy(true);
    try {
      await saveProfile({ ...profile, kcalTarget: draft.kcal, proteinTarget: draft.protein, carbsTarget: draft.carbs, fatTarget: draft.fat });
      toast('Objetivo diario guardado');
      onClose();
    } catch (error) {
      toastError(error);
      setBusy(false);
    }
  }

  return (
    <Sheet title="Objetivo diario" onClose={onClose}>
      <p className="mb-5 text-ink-soft">Completa lo que sigues y deja vacío lo demás.</p>
      <NutritionFields whole value={draft} onChange={setDraft} />
      {tooLow && <p role="alert" className="mt-4 text-danger">Las calorías deben ser al menos 500.</p>}
      {allMacros && fromMacros > 0 && Math.abs(fromMacros - (draft.kcal ?? 0)) > 50 && (
        <p className="mt-4 text-ink-soft">
          Estos macros suman {formatNumber(fromMacros)} kcal.{' '}
          <button type="button" className="min-h-11 font-semibold text-ink underline underline-offset-4" onClick={() => setDraft({ ...draft, kcal: fromMacros })}>Usar ese total</button>
        </p>
      )}
      <Button className="mt-6 w-full" disabled={busy || tooLow} onClick={() => void save()}>Guardar objetivo</Button>
    </Sheet>
  );
}
