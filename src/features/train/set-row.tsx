import { Check } from 'lucide-react';
import { useRef } from 'react';
import type { Exercise, SetType, WorkoutSet } from '../../../shared/schemas.ts';
import type { ActiveSet } from '../../lib/training.ts';
import { distanceUnit, formatDuration, kgToUnit, metresToUnit, typed, unitToKg, unitToMetres, type Units } from '../../lib/units.ts';
import { NumberField } from '../../ui/number-field.tsx';

export const typeNames: Record<SetType, string> = { normal: 'Normal', warmup: 'Calentamiento', drop: 'Descendente', failure: 'Al fallo' };
const typeMarks: Record<SetType, string | null> = { normal: null, warmup: 'C', drop: 'D', failure: 'F' };

type Values = Pick<WorkoutSet, 'weightKg' | 'reps' | 'distanceM' | 'durationS'>;
type Column = {
  heading: string;
  field: keyof Values;
  format: 'decimal' | 'whole' | 'duration';
  max: number;
  show: (stored: number) => number;
  store: (shown: number) => number;
};

const same = (n: number) => n;

function columns(exercise: Exercise, units: Units): Column[] {
  const { weightUnit } = units;
  const distance = distanceUnit(exercise, units);
  const weight: Column = {
    heading: weightUnit, field: 'weightKg', format: 'decimal', max: Math.floor(kgToUnit(2000, weightUnit)),
    show: (n) => kgToUnit(n, weightUnit), store: (n) => unitToKg(n, weightUnit),
  };
  const reps: Column = { heading: 'Reps', field: 'reps', format: 'whole', max: 10000, show: same, store: same };
  const time: Column = { heading: 'Tiempo', field: 'durationS', format: 'duration', max: 359_999, show: same, store: same };
  const far: Column = {
    heading: distance, field: 'distanceM', format: 'decimal', max: Math.floor(metresToUnit(1_000_000, distance)),
    show: (n) => metresToUnit(n, distance), store: (n) => unitToMetres(n, distance),
  };
  return { weight_reps: [weight, reps], reps: [reps], duration: [time], distance_duration: [far, time] }[exercise.kind];
}

export const setHeadings = (exercise: Exercise, units: Units) => columns(exercise, units).map((c) => c.heading);

export function SetRow({ set, number, exercise, units, suggestion, onChange, onTick, onDetails }: {
  set: ActiveSet;
  number: number;
  exercise: Exercise;
  units: Units;
  suggestion: Values;
  onChange: (change: Partial<ActiveSet>) => void;
  /** Gives false when there is nothing to record yet */
  onTick: () => boolean;
  onDetails: () => void;
}) {
  const row = useRef<HTMLTableRowElement>(null);
  const mark = typeMarks[set.type];
  const tone = set.done ? 'bg-success-soft' : 'bg-surface';

  return (
    <tr ref={row}>
      <td className={`rounded-l-sm p-0 ${tone}`}>
        <button
          type="button" onClick={onDetails}
          aria-label={`Serie ${number}, ${typeNames[set.type]}. Ver detalles`}
          className="relative grid h-14 w-full place-items-center text-lg font-bold"
        >
          {mark ?? number}
          {(set.effort !== null || set.note) && <span aria-hidden className="absolute bottom-2 h-1 w-4 rounded-full bg-ink" />}
        </button>
      </td>
      {columns(exercise, units).map((c) => {
        const stored = set[c.field];
        const hint = suggestion[c.field];
        return (
          <td key={c.field} className={`px-1 py-0 ${tone}`}>
            <NumberField
              aria-label={`${c.heading}, serie ${number}`}
              format={c.format} max={c.max}
              value={stored === null ? null : c.show(stored)}
              placeholder={hint === null ? '' : c.format === 'duration' ? formatDuration(hint) : typed(c.show(hint))}
              onChange={(n) => onChange({ [c.field]: n === null ? null : c.store(n) })}
              className={`h-11 w-full min-w-0 rounded-sm text-center text-xl font-bold tabular-nums placeholder:font-medium placeholder:text-ink-soft ${set.done ? 'bg-transparent' : 'bg-muted'}`}
            />
          </td>
        );
      })}
      <td className={`rounded-r-sm p-0 ${tone}`}>
        <button
          type="button" aria-pressed={set.done} aria-label={`Serie ${number} hecha`}
          onClick={() => {
            if (!onTick()) row.current?.querySelector('input')?.focus();
          }}
          className="grid h-14 w-full place-items-center"
        >
          <span className={`grid size-10 place-items-center rounded-full ${set.done ? 'bg-success text-on-success' : 'border-2 border-line text-ink-soft'}`}>
            <Check size={22} strokeWidth={3} />
          </span>
        </button>
      </td>
    </tr>
  );
}
