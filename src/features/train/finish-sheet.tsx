import { useState } from 'react';
import { useNavigate } from 'react-router';
import { saveRoutine, useProfile, useRoutines } from '../../lib/data.ts';
import { enqueue, setActive } from '../../lib/local.ts';
import { countSets, finishWorkout, routineFrom, secondsOf, volumeKg, type ActiveWorkout } from '../../lib/training.ts';
import { formatMinutes, formatNumber, kgToUnit } from '../../lib/units.ts';
import { Button, TextField } from '../../ui/controls.tsx';
import { Sheet } from '../../ui/sheet.tsx';
import { toast } from '../../ui/toast.tsx';

export function FinishSheet({ workout, onClose }: { workout: ActiveWorkout; onClose: () => void }) {
  const navigate = useNavigate();
  const { weightUnit } = useProfile();
  const { data: routines } = useRoutines();
  const [name, setName] = useState(workout.name);
  const [note, setNote] = useState(workout.note);
  const [asRoutine, setAsRoutine] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  const correcting = workout.finishedAt !== null;
  const named = { ...workout, name, note: note.trim() };
  const result = finishWorkout(named, new Date());
  const unticked = workout.exercises.flatMap((e) => e.sets).filter((s) => !s.done && [s.weightKg, s.reps, s.distanceM, s.durationS].some((v) => v !== null)).length;

  const discard = () => {
    setActive(null);
    void navigate(correcting ? `/workouts/${workout.id}` : '/', { replace: true });
  };

  if (discarding) {
    return (
      <Sheet title={correcting ? '¿Descartar los cambios?' : '¿Descartar este entrenamiento?'} onClose={() => setDiscarding(false)}>
        <p className="mb-5 text-ink-soft">{correcting ? 'El entrenamiento queda como estaba.' : 'Se pierde todo lo que registraste en él.'}</p>
        <div className="grid gap-2.5">
          <Button look="danger" onClick={discard}>{correcting ? 'Descartar cambios' : 'Descartar entrenamiento'}</Button>
          <Button look="quiet" onClick={() => setDiscarding(false)}>Seguir</Button>
        </div>
      </Sheet>
    );
  }

  if (!result) {
    return (
      <Sheet title="Aún no marcaste series" onClose={onClose}>
        <p className="mb-5 text-ink-soft">Marca el círculo de cada serie que hiciste y luego termina.</p>
        <div className="grid gap-2.5">
          <Button look="ink" onClick={onClose}>Volver al entrenamiento</Button>
          <Button look="danger" onClick={() => setDiscarding(true)}>{correcting ? 'Descartar cambios' : 'Descartar entrenamiento'}</Button>
        </div>
      </Sheet>
    );
  }

  const save = () => {
    enqueue({ kind: 'workout', data: result });
    if (asRoutine) {
      const position = Math.max(-1, ...(routines ?? []).map((r) => r.position)) + 1;
      saveRoutine(routineFrom(named, position)).catch(() => toast('El entrenamiento está guardado, pero la rutina no. Créala desde Entrenar.'));
    }
    setActive(null);
    toast(navigator.onLine ? 'Entrenamiento guardado' : 'Guardado en este teléfono. Se sube cuando tengas señal.');
    void navigate(`/workouts/${result.id}`, { replace: true });
  };

  const volume = kgToUnit(volumeKg(result), weightUnit);
  const sets = countSets(result);

  return (
    <Sheet title={correcting ? 'Guardar cambios' : 'Terminar entrenamiento'} onClose={onClose}>
      <p className="text-lg">
        {sets} {sets === 1 ? 'serie' : 'series'} en {formatMinutes(secondsOf(result))}{volume > 0 && `, ${formatNumber(volume)} ${weightUnit} levantados`}.
      </p>
      {unticked > 0 && (
        <p className="mt-3 rounded-sm bg-danger-soft px-4 py-3">
          {unticked === 1 ? 'Hay 1 serie con números sin marcar. No se guardará.' : `Hay ${unticked} series con números sin marcar. No se guardarán.`}
        </p>
      )}
      <div className="mt-5 grid gap-4">
        <TextField label="Nombre" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Nota" maxLength={500} placeholder="Opcional" value={note} onChange={(e) => setNote(e.target.value)} />
        {!workout.routineId && !correcting && (
          <label className="flex min-h-11 items-center gap-3 font-semibold">
            <input type="checkbox" checked={asRoutine} onChange={(e) => setAsRoutine(e.target.checked)} className="size-6 accent-ink" />
            Guardarlo como rutina para repetirlo
          </label>
        )}
        <Button onClick={save}>{correcting ? 'Guardar cambios' : 'Guardar entrenamiento'}</Button>
        <Button look="plain" size="small" onClick={() => setDiscarding(true)}>{correcting ? 'Descartar cambios' : 'Descartar entrenamiento'}</Button>
      </div>
    </Sheet>
  );
}
