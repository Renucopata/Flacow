import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import { exerciseKinds, muscleNames, muscles, type Exercise, type ExerciseKind, type Muscle } from '../../../shared/schemas.ts';
import { createExercise, useLastSets, useLibrary } from '../../lib/data.ts';
import { search } from '../../lib/nutrition.ts';
import { uuid } from '../../lib/uuid.ts';
import { Button, inputClass, TextField } from '../../ui/controls.tsx';
import { Sheet } from '../../ui/sheet.tsx';

const kindNames: Record<ExerciseKind, string> = {
  weight_reps: 'Peso y reps',
  reps: 'Solo reps',
  duration: 'Tiempo',
  distance_duration: 'Distancia y tiempo',
};

/** Pick one or several exercises. The ones used lately come first. */
export function ExercisePicker({ onClose, onPick }: { onClose: () => void; onPick: (exercises: Exercise[]) => void }) {
  const { exercises } = useLibrary();
  const last = useLastSets();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [picked, setPicked] = useState<Exercise[]>([]);
  const [creating, setCreating] = useState(false);

  const found = search(muscle ? exercises.filter((e) => e.muscle === muscle) : exercises, query);
  const shown = query
    ? found
    : [...found].sort((a, b) => (last[b.id]?.finishedAt ?? '').localeCompare(last[a.id]?.finishedAt ?? ''));

  const toggle = (e: Exercise) =>
    setPicked((now) => (now.some((p) => p.id === e.id) ? now.filter((p) => p.id !== e.id) : [...now, e]));

  if (creating) {
    return <NewExercise name={query.trim()} onClose={() => setCreating(false)} onCreated={(e) => onPick([...picked, e])} />;
  }

  return (
    <Sheet title="Agregar ejercicios" onClose={onClose}>
      <input
        type="search" aria-label="Buscar ejercicios" placeholder="Buscar" value={query} enterKeyHint="search"
        onChange={(e) => setQuery(e.target.value)} className={inputClass}
      />
      <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {muscles.map((m) => (
          <button
            key={m} type="button" aria-pressed={m === muscle} onClick={() => setMuscle(m === muscle ? null : m)}
            className="min-h-11 shrink-0 rounded-full bg-muted px-4 text-[0.9375rem] font-semibold aria-pressed:bg-ink aria-pressed:text-surface"
          >
            {muscleNames[m]}
          </button>
        ))}
      </div>

      <ul className="mt-2 h-[46dvh] divide-y divide-line overflow-y-auto overscroll-contain">
        {shown.map((e) => {
          const on = picked.some((p) => p.id === e.id);
          return (
            <li key={e.id}>
              <button type="button" aria-pressed={on} onClick={() => toggle(e)} className="flex min-h-15 w-full items-center justify-between gap-3 text-left">
                <span>
                  <span className="block text-lg font-semibold">{e.name}</span>
                  <span className="text-[0.9375rem] text-ink-soft">{muscleNames[e.muscle]}</span>
                </span>
                <span className={`mr-1 grid size-8 shrink-0 place-items-center rounded-full ${on ? 'bg-success text-on-success' : 'bg-muted'}`}>
                  {on ? <Check size={20} strokeWidth={3} /> : <Plus size={20} />}
                </span>
              </button>
            </li>
          );
        })}
        <li>
          <button type="button" onClick={() => setCreating(true)} className="flex min-h-15 w-full items-center gap-3 text-left text-lg font-semibold">
            <Plus size={22} />{query.trim() ? `Crear "${query.trim()}"` : 'Crear un ejercicio'}
          </button>
        </li>
      </ul>

      <Button className="mt-4 w-full" disabled={!picked.length} onClick={() => onPick(picked)}>
        {picked.length > 1 ? `Agregar ${picked.length} ejercicios` : 'Agregar ejercicio'}
      </Button>
    </Sheet>
  );
}

function NewExercise({ name: initial, onClose, onCreated }: { name: string; onClose: () => void; onCreated: (e: Exercise) => void }) {
  const [name, setName] = useState(initial);
  const [kind, setKind] = useState<ExerciseKind>('weight_reps');
  const [muscle, setMuscle] = useState<Muscle>('Full body');
  return (
    <Sheet title="Nuevo ejercicio" onClose={onClose}>
      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          onCreated(createExercise({ id: uuid(), name: name.trim(), kind, muscle }));
        }}
      >
        <TextField label="Nombre" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <Options label="¿Qué registras?" value={kind} options={exerciseKinds.map((k) => [k, kindNames[k]])} onChange={setKind} />
        <Options label="Grupo muscular" value={muscle} options={muscles.map((m) => [m, muscleNames[m]])} onChange={setMuscle} />
        <Button type="submit" disabled={!name.trim()}>Crear y agregar</Button>
      </form>
    </Sheet>
  );
}

function Options<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: [T, string][]; onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, text]) => (
          <button
            key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}
            className="min-h-11 rounded-full bg-muted px-4 text-[0.9375rem] font-semibold aria-pressed:bg-ink aria-pressed:text-surface"
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
