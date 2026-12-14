import { ArrowDown, ArrowUp, Minus, Plus, Timer, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import type { Routine, RoutineExercise } from '../../../shared/schemas.ts';
import { deleteRoutine, saveRoutine, useLastSets, useLibrary, useRoutines } from '../../lib/data.ts';
import { getPending } from '../../lib/local.ts';
import { DEFAULT_REST, newExercise } from '../../lib/training.ts';
import { formatDuration } from '../../lib/units.ts';
import { Button, IconButton, TextField } from '../../ui/controls.tsx';
import { Loading, SectionTitle, SubScreen } from '../../ui/screen.tsx';
import { Sheet } from '../../ui/sheet.tsx';
import { toast, toastError } from '../../ui/toast.tsx';
import { ExercisePicker } from './exercise-picker.tsx';
import { RestSheet } from './rest.tsx';
import { starterExercises } from './starters.ts';

export function RoutineEditor() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const from = params.get('from');
  const { data: routines } = useRoutines();
  if (!routines) return <SubScreen title="Routine"><Loading /></SubScreen>;

  const existing = routines.find((r) => r.id === id);
  const position = Math.max(-1, ...routines.map((r) => r.position)) + 1;
  const initial = existing ?? { id, name: from ?? '', position, exercises: starterExercises(from) };
  return <Editor key={id} initial={initial} exists={!!existing} />;
}

function Editor({ initial, exists }: { initial: Routine; exists: boolean }) {
  const navigate = useNavigate();
  const { exerciseById } = useLibrary();
  const last = useLastSets();
  const [name, setName] = useState(initial.name);
  const [items, setItems] = useState(initial.exercises);
  const [picking, setPicking] = useState(false);
  const [resting, setResting] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  const change = (index: number, fields: Partial<RoutineExercise>) =>
    setItems((now) => now.map((item, i) => (i === index ? { ...item, ...fields } : item)));
  const move = (index: number, by: -1 | 1) =>
    setItems((now) => {
      const list = now.toSpliced(index, 1);
      list.splice(index + by, 0, now[index]!);
      return list;
    });

  async function run(task: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await task();
      toast(done);
      void navigate('/', { replace: true });
    } catch (error) {
      // A brand-new exercise has to reach the server before a routine can use it
      const waiting = items.some((item) => getPending().some((p) => p.data.id === item.exerciseId));
      if (waiting) toast('A new exercise is still uploading. Try again in a moment.');
      else toastError(error);
      setBusy(false);
    }
  }

  return (
    <SubScreen title={exists ? 'Edit routine' : 'New routine'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => saveRoutine({ ...initial, name: name.trim(), exercises: items }), 'Routine saved');
        }}
      >
        <TextField label="Name" required maxLength={80} placeholder="Push, Legs, Monday" value={name} onChange={(e) => setName(e.target.value)} />

        <SectionTitle>Exercises</SectionTitle>
        <ul className="grid gap-2.5">
          {items.map((item, i) => {
            const exercise = exerciseById.get(item.exerciseId);
            const label = exercise?.name ?? 'Exercise';
            return (
              <li key={`${item.exerciseId}-${i}`} className="rounded-md bg-surface py-3 pr-2 pl-4">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold">{label}</span>
                  <span className="flex">
                    <IconButton label={`Move ${label} up`} disabled={i === 0} className="disabled:opacity-25" onClick={() => move(i, -1)}><ArrowUp size={20} /></IconButton>
                    <IconButton label={`Move ${label} down`} disabled={i === items.length - 1} className="disabled:opacity-25" onClick={() => move(i, 1)}><ArrowDown size={20} /></IconButton>
                    <IconButton label={`Remove ${label}`} onClick={() => setItems((now) => now.toSpliced(i, 1))}><Trash2 size={20} /></IconButton>
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between pr-2">
                  <div className="flex items-center rounded-full bg-muted">
                    <IconButton label="One set less" disabled={item.sets <= 1} className="disabled:opacity-30" onClick={() => change(i, { sets: item.sets - 1 })}><Minus size={18} /></IconButton>
                    <span aria-live="polite" className="min-w-14 text-center font-semibold tabular-nums">{item.sets} {item.sets === 1 ? 'set' : 'sets'}</span>
                    <IconButton label="One set more" disabled={item.sets >= 20} className="disabled:opacity-30" onClick={() => change(i, { sets: item.sets + 1 })}><Plus size={18} /></IconButton>
                  </div>
                  <Button look="quiet" size="small" aria-label={`Rest after each set of ${label}`} onClick={() => setResting(i)}>
                    <Timer size={18} />{item.restSeconds ? formatDuration(item.restSeconds) : 'Off'}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        <Button look={items.length ? 'quiet' : 'ink'} className="mt-3 w-full" onClick={() => setPicking(true)}><Plus size={22} />Add exercises</Button>

        <Button type="submit" className="mt-8 w-full" disabled={busy || !name.trim() || !items.length}>Save routine</Button>
        {exists && <Button look="plain" size="small" className="mt-3 w-full" onClick={() => setDeleting(true)}>Delete routine</Button>}
      </form>

      {picking && (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={(exercises) => {
            setItems((now) => [...now, ...exercises.map((e) => ({
              exerciseId: e.id, sets: Math.min(20, newExercise(e, last[e.id]?.sets.length).sets.length), restSeconds: DEFAULT_REST, note: '',
            }))]);
            setPicking(false);
          }}
        />
      )}
      {resting !== null && (
        <RestSheet
          seconds={items[resting]!.restSeconds} onClose={() => setResting(null)}
          onChange={(restSeconds) => { change(resting, { restSeconds }); setResting(null); }}
        />
      )}
      {deleting && (
        <Sheet title={`Delete ${initial.name}?`} onClose={() => setDeleting(false)}>
          <p className="mb-5 text-ink-soft">Workouts you did with it stay in your history.</p>
          <Button look="danger" className="w-full" disabled={busy} onClick={() => void run(() => deleteRoutine(initial.id), 'Routine deleted')}>Delete routine</Button>
        </Sheet>
      )}
    </SubScreen>
  );
}
