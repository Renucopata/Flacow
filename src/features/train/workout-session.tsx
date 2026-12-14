import { ArrowDown, ArrowUp, ChevronDown, LineChart, MessageSquareText, MoreHorizontal, Plus, Timer, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import type { Exercise, WorkoutSet } from '../../../shared/schemas.ts';
import { useLastSets, useLibrary, useProfile } from '../../lib/data.ts';
import { updateActive, useActive } from '../../lib/local.ts';
import { completeSet, describeSet, newExercise, newSet, suggest, type ActiveExercise, type ActiveSet } from '../../lib/training.ts';
import { formatDuration } from '../../lib/units.ts';
import { SetBar } from '../../ui/barbell.tsx';
import { Button, IconButton } from '../../ui/controls.tsx';
import { Hero } from '../../ui/screen.tsx';
import { MenuItem, Sheet } from '../../ui/sheet.tsx';
import { toast } from '../../ui/toast.tsx';
import { Elapsed } from './elapsed.tsx';
import { ExercisePicker } from './exercise-picker.tsx';
import { FinishSheet } from './finish-sheet.tsx';
import { RestSheet, RestTimer } from './rest.tsx';
import { SetDetails } from './set-details.tsx';
import { SetRow, setHeadings } from './set-row.tsx';

const changeExercise = (id: string, change: (e: ActiveExercise) => ActiveExercise) =>
  updateActive((w) => ({ ...w, exercises: w.exercises.map((e) => (e.id === id ? change(e) : e)) }));

const changeSet = (exerciseId: string, setId: string, change: Partial<ActiveSet>) =>
  changeExercise(exerciseId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...change } : s)) }));

export function WorkoutSession() {
  const navigate = useNavigate();
  const workout = useActive();
  const last = useLastSets();
  const { exerciseById, ready } = useLibrary();
  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [openedEmpty] = useState(!workout);

  // Finishing also clears the workout, but then the finish sheet decides where to go next
  if (!workout) return openedEmpty ? <Navigate to="/" replace /> : null;

  const add = (exercises: Exercise[]) => {
    updateActive((w) => ({
      ...w,
      // Start with as many sets as last time
      exercises: [...w.exercises, ...exercises.map((e) => newExercise(e, last[e.id]?.sets.length))],
    }));
    setPicking(false);
  };

  return (
    <>
      <Hero sticky className="pb-3">
        <div className="flex items-center gap-2">
          <IconButton label="Volver sin terminar el entrenamiento" className="-ml-3" onClick={() => void navigate('/')}><ChevronDown size={28} /></IconButton>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[0.9375rem] font-semibold text-on-hero-soft">{workout.name}</h1>
            <p className="display text-2xl tabular-nums">
              {workout.finishedAt ? 'Corrigiendo' : <Elapsed since={workout.startedAt} />}
            </p>
          </div>
          <Button size="medium" className="px-6" onClick={() => setFinishing(true)}>{workout.finishedAt ? 'Guardar' : 'Terminar'}</Button>
        </div>
        {workout.exercises.length > 0 && (
          <div className="mt-2"><SetBar groups={workout.exercises.map((e) => e.sets.map((s) => s.done))} /></div>
        )}
      </Hero>

      <main className="px-5 pt-6 pb-[calc(8rem+env(safe-area-inset-bottom))]">
        {workout.exercises.length === 0 && (
          <p className="mb-5 text-lg text-ink-soft">Agrega el primer ejercicio. Tus números de la última vez ya estarán puestos.</p>
        )}
        <div className="grid gap-9">
          {workout.exercises.map((e, i) => {
            const exercise = exerciseById.get(e.exerciseId);
            if (!exercise) return ready ? null : <p key={e.id} className="text-ink-soft">Cargando ejercicio</p>;
            return (
              <ExerciseBlock
                key={e.id} item={e} exercise={exercise} last={last[e.exerciseId]?.sets}
                first={i === 0} final={i === workout.exercises.length - 1} timed={!workout.finishedAt}
              />
            );
          })}
        </div>
        <Button look={workout.exercises.length ? 'quiet' : 'ink'} className="mt-8 w-full" onClick={() => setPicking(true)}>
          <Plus size={22} />Agregar ejercicio
        </Button>
      </main>

      {workout.rest && <RestTimer rest={workout.rest} />}
      {picking && <ExercisePicker onClose={() => setPicking(false)} onPick={add} />}
      {finishing && <FinishSheet workout={workout} onClose={() => setFinishing(false)} />}
    </>
  );
}

function ExerciseBlock({ item, exercise, last, first, final, timed }: {
  item: ActiveExercise; exercise: Exercise; last?: WorkoutSet[]; first: boolean; final: boolean; timed: boolean;
}) {
  const navigate = useNavigate();
  const units = useProfile();
  const [open, setOpen] = useState<'menu' | 'rest' | 'note' | null>(null);
  const [details, setDetails] = useState<string | null>(null);
  const close = () => setOpen(null);

  const tick = (set: ActiveSet, index: number): boolean => {
    if (set.done) {
      changeSet(item.id, set.id, { done: false });
      return true;
    }
    const done = completeSet(set, suggest(item.sets, index, last), exercise.kind);
    if (!done) return false;
    changeSet(item.id, set.id, done);
    // Rest starts by itself, except after the very last set
    const more = !final || item.sets.some((s) => s.id !== set.id && !s.done);
    if (timed && item.restSeconds && more) {
      updateActive((w) => ({ ...w, rest: { seconds: item.restSeconds, endsAt: Date.now() + item.restSeconds * 1000 } }));
    }
    return true;
  };

  const move = (by: -1 | 1) => {
    updateActive((w) => {
      const list = [...w.exercises];
      const at = list.findIndex((e) => e.id === item.id);
      const [moved] = list.splice(at, 1);
      list.splice(at + by, 0, moved!);
      return { ...w, exercises: list };
    });
    close();
  };

  const remove = () => {
    let at = 0;
    updateActive((w) => {
      at = w.exercises.findIndex((e) => e.id === item.id);
      return { ...w, exercises: w.exercises.filter((e) => e.id !== item.id) };
    });
    toast(`Quitaste ${exercise.name}`, {
      label: 'Deshacer', run: () => updateActive((w) => ({ ...w, exercises: w.exercises.toSpliced(at, 0, item) })),
    });
  };

  const shown = item.sets.find((s) => s.id === details);

  return (
    <section aria-label={exercise.name}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="display text-[1.375rem]">{exercise.name}</h2>
          {last && <p className="mt-0.5 text-[0.9375rem] text-ink-soft">Última vez: {summarise(last, exercise, units)}</p>}
        </div>
        <IconButton label={`Opciones de ${exercise.name}`} className="-mt-1.5 -mr-2.5" onClick={() => setOpen('menu')}><MoreHorizontal size={24} /></IconButton>
      </div>
      {item.note && <p className="mt-1 whitespace-pre-line">{item.note}</p>}

      <table className="mt-3 w-full table-fixed border-separate border-spacing-y-1.5">
        <thead>
          <tr className="text-left text-sm text-ink-soft">
            <th scope="col" className="w-13 pb-0.5 text-center font-medium">Serie</th>
            {setHeadings(exercise, units).map((h) => <th key={h} scope="col" className="pb-0.5 text-center font-medium">{h}</th>)}
            <th scope="col" className="w-15"><span className="sr-only">Hecha</span></th>
          </tr>
        </thead>
        <tbody>
          {item.sets.map((set, i) => (
            <SetRow
              key={set.id} set={set} number={i + 1} exercise={exercise} units={units}
              suggestion={suggest(item.sets, i, last)}
              onChange={(change) => changeSet(item.id, set.id, change)}
              onTick={() => tick(set, i)}
              onDetails={() => setDetails(set.id)}
            />
          ))}
        </tbody>
      </table>

      <div className="mt-1.5 flex gap-2">
        <Button look="quiet" size="small" className="flex-1" onClick={() => changeExercise(item.id, (e) => ({ ...e, sets: [...e.sets, newSet()] }))}>
          <Plus size={18} />Agregar serie
        </Button>
        {timed && (
          <Button look="quiet" size="small" aria-label={`Descanso: ${item.restSeconds ? formatDuration(item.restSeconds) : 'sin descanso'}`} onClick={() => setOpen('rest')}>
            <Timer size={18} />{item.restSeconds ? formatDuration(item.restSeconds) : 'No'}
          </Button>
        )}
      </div>

      {open === 'menu' && (
        <Sheet title={exercise.name} onClose={close}>
          <MenuItem icon={<MessageSquareText size={22} />} onClick={() => setOpen('note')}>{item.note ? 'Editar nota' : 'Agregar nota'}</MenuItem>
          <MenuItem icon={<LineChart size={22} />} onClick={() => void navigate(`/exercises/${exercise.id}`)}>Ver progreso</MenuItem>
          <MenuItem icon={<ArrowUp size={22} />} disabled={first} onClick={() => move(-1)}>Subir</MenuItem>
          <MenuItem icon={<ArrowDown size={22} />} disabled={final} onClick={() => move(1)}>Bajar</MenuItem>
          <MenuItem icon={<Trash2 size={22} />} danger onClick={remove}>Quitar del entrenamiento</MenuItem>
        </Sheet>
      )}
      {open === 'rest' && (
        <RestSheet
          seconds={item.restSeconds} onClose={close}
          onChange={(restSeconds) => { changeExercise(item.id, (e) => ({ ...e, restSeconds })); close(); }}
        />
      )}
      {open === 'note' && (
        <NoteSheet
          title={`Nota de ${exercise.name}`} note={item.note} onClose={close}
          onSave={(note) => { changeExercise(item.id, (e) => ({ ...e, note })); close(); }}
        />
      )}
      {shown && (
        <SetDetails
          set={shown} number={item.sets.indexOf(shown) + 1} onClose={() => setDetails(null)}
          onChange={(change) => changeSet(item.id, shown.id, change)}
          onRemove={item.sets.length > 1 ? () => {
            setDetails(null);
            changeExercise(item.id, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== shown.id) }));
          } : undefined}
        />
      )}
    </section>
  );
}

/** "80 kg × 8, 80 kg × 7, 75 kg × 8", shortened when every set was the same. */
function summarise(sets: WorkoutSet[], exercise: Exercise, units: Parameters<typeof describeSet>[2]): string {
  const texts = sets.map((s) => describeSet(s, exercise, units));
  if (texts.length > 1 && texts.every((t) => t === texts[0])) return `${texts.length} series de ${texts[0]}`;
  return texts.length > 3 ? `${texts.slice(0, 3).join(', ')} y ${texts.length - 3} más` : texts.join(', ');
}

export function NoteSheet({ title, note, onClose, onSave }: { title: string; note: string; onClose: () => void; onSave: (note: string) => void }) {
  const [text, setText] = useState(note);
  return (
    <Sheet title={title} onClose={onClose}>
      <textarea
        aria-label={title} rows={4} maxLength={500} value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Altura del asiento, agarre, cómo te sentiste"
        className="block w-full rounded-sm border border-line bg-surface p-4 text-base placeholder:text-ink-soft"
      />
      <Button className="mt-4 w-full" onClick={() => onSave(text.trim())}>Guardar nota</Button>
    </Sheet>
  );
}
