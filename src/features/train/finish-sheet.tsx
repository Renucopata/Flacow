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
      <Sheet title={correcting ? 'Drop your changes?' : 'Discard this workout?'} onClose={() => setDiscarding(false)}>
        <p className="mb-5 text-ink-soft">{correcting ? 'The workout stays as it was.' : 'Everything you logged in it will be lost.'}</p>
        <div className="grid gap-2.5">
          <Button look="danger" onClick={discard}>{correcting ? 'Drop changes' : 'Discard workout'}</Button>
          <Button look="quiet" onClick={() => setDiscarding(false)}>Keep going</Button>
        </div>
      </Sheet>
    );
  }

  if (!result) {
    return (
      <Sheet title="No sets ticked yet" onClose={onClose}>
        <p className="mb-5 text-ink-soft">Tick the circle next to each set you did, then finish.</p>
        <div className="grid gap-2.5">
          <Button look="ink" onClick={onClose}>Back to the workout</Button>
          <Button look="danger" onClick={() => setDiscarding(true)}>{correcting ? 'Drop changes' : 'Discard workout'}</Button>
        </div>
      </Sheet>
    );
  }

  const save = () => {
    enqueue({ kind: 'workout', data: result });
    if (asRoutine) {
      const position = Math.max(-1, ...(routines ?? []).map((r) => r.position)) + 1;
      saveRoutine(routineFrom(named, position)).catch(() => toast('The workout is safe, but the routine could not be saved. Create it from the Train screen.'));
    }
    setActive(null);
    toast(navigator.onLine ? 'Workout saved' : 'Saved on this phone. It uploads when you have signal.');
    void navigate(`/workouts/${result.id}`, { replace: true });
  };

  const volume = kgToUnit(volumeKg(result), weightUnit);
  const sets = countSets(result);

  return (
    <Sheet title={correcting ? 'Save changes' : 'Finish workout'} onClose={onClose}>
      <p className="text-lg">
        {sets} {sets === 1 ? 'set' : 'sets'} in {formatMinutes(secondsOf(result))}{volume > 0 && `, ${formatNumber(volume)} ${weightUnit} lifted`}.
      </p>
      {unticked > 0 && (
        <p className="mt-3 rounded-sm bg-danger-soft px-4 py-3">
          {unticked === 1 ? '1 set has numbers but is not ticked. It' : `${unticked} sets have numbers but are not ticked. They`} will not be saved.
        </p>
      )}
      <div className="mt-5 grid gap-4">
        <TextField label="Name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Note" maxLength={500} placeholder="Optional" value={note} onChange={(e) => setNote(e.target.value)} />
        {!workout.routineId && !correcting && (
          <label className="flex min-h-11 items-center gap-3 font-semibold">
            <input type="checkbox" checked={asRoutine} onChange={(e) => setAsRoutine(e.target.checked)} className="size-6 accent-ink" />
            Keep it as a routine to repeat
          </label>
        )}
        <Button onClick={save}>{correcting ? 'Save changes' : 'Save workout'}</Button>
        <Button look="plain" size="small" onClick={() => setDiscarding(true)}>{correcting ? 'Drop changes' : 'Discard workout'}</Button>
      </div>
    </Sheet>
  );
}
