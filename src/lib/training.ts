import type { Exercise, LastSets, Routine, SetType, Workout, WorkoutSet } from '../../shared/schemas.ts';
import { distanceUnit, formatDuration, formatNumber, kgToUnit, metresToUnit, type Units } from './units.ts';
import { uuid } from './uuid.ts';

/** A workout in progress. Lives on the phone until it is finished. */
export type ActiveSet = WorkoutSet & { id: string; done: boolean };
export type ActiveExercise = { id: string; exerciseId: string; note: string; restSeconds: number; sets: ActiveSet[] };
export type ActiveWorkout = {
  id: string;
  routineId: string | null;
  name: string;
  note: string;
  startedAt: string;
  exercises: ActiveExercise[];
  rest: { endsAt: number; seconds: number } | null;
  /** Set when an already finished workout is being corrected, so its time stays as it was */
  finishedAt: string | null;
};

export const DEFAULT_REST = 90;
const DEFAULT_SETS = 3;

const emptyValues = { weightKg: null, reps: null, distanceM: null, durationS: null, effort: null, note: '' };
export const newSet = (type: SetType = 'normal'): ActiveSet => ({ id: uuid(), done: false, type, ...emptyValues });

export function newExercise(exercise: Pick<Exercise, 'id' | 'kind'>, sets?: number, restSeconds = DEFAULT_REST, note = ''): ActiveExercise {
  const count = sets ?? (exercise.kind === 'distance_duration' ? 1 : DEFAULT_SETS);
  return { id: uuid(), exerciseId: exercise.id, note, restSeconds, sets: Array.from({ length: count }, () => newSet()) };
}

export function startWorkout(now: Date, routine?: Routine): ActiveWorkout {
  const hour = now.getHours();
  const part = hour < 5 ? 'noche' : hour < 12 ? 'mañana' : hour < 19 ? 'tarde' : 'noche';
  return {
    id: uuid(),
    routineId: routine?.id ?? null,
    name: routine?.name ?? `Entrenamiento de la ${part}`,
    note: '',
    startedAt: now.toISOString(),
    finishedAt: null,
    rest: null,
    exercises: (routine?.exercises ?? []).map((e) => ({
      id: uuid(), exerciseId: e.exerciseId, note: e.note, restSeconds: e.restSeconds,
      sets: Array.from({ length: e.sets }, () => newSet()),
    })),
  };
}

/** Opens a finished workout for correction. */
export const reopenWorkout = (w: Workout): ActiveWorkout => ({
  ...w,
  rest: null,
  exercises: w.exercises.map((e) => ({
    id: uuid(), exerciseId: e.exerciseId, note: e.note, restSeconds: DEFAULT_REST,
    sets: e.sets.map((s) => ({ ...s, id: uuid(), done: true })),
  })),
});

/** Only ticked sets count. Returns null when there are none. */
export function finishWorkout(active: ActiveWorkout, now: Date): Workout | null {
  const exercises = active.exercises
    .map((e) => ({
      exerciseId: e.exerciseId,
      note: e.note,
      sets: e.sets.filter((s) => s.done).map(({ id: _, done: __, ...set }) => set),
    }))
    .filter((e) => e.sets.length);
  if (!exercises.length) return null;
  const now_ = now.toISOString();
  return {
    id: active.id,
    routineId: active.routineId,
    name: active.name.trim() || 'Entrenamiento',
    note: active.note,
    startedAt: active.startedAt,
    // The clock may have been moved back since the start
    finishedAt: active.finishedAt ?? (now_ > active.startedAt ? now_ : active.startedAt),
    exercises,
  };
}

/** Turns what was just done into a routine to repeat. */
export function routineFrom(active: ActiveWorkout, position: number): Routine {
  return {
    id: uuid(),
    name: active.name.trim() || 'Entrenamiento',
    position,
    exercises: active.exercises
      .map((e) => ({ exerciseId: e.exerciseId, sets: Math.min(20, e.sets.filter((s) => s.done).length), restSeconds: e.restSeconds, note: '' }))
      .filter((e) => e.sets > 0),
  };
}

type Values = Pick<WorkoutSet, 'weightKg' | 'reps' | 'distanceM' | 'durationS'>;

/**
 * The grey numbers in an empty set: what you'd most likely do next. Ticking the set accepts them.
 * Normally that is the same set from last time. If you changed the weight on the previous set today, the new weight carries on.
 */
export function suggest(sets: ActiveSet[], index: number, last: WorkoutSet[] = []): Values {
  const then = last[index];
  const before = sets[index - 1];
  if (!before?.done) return then ?? { weightKg: null, reps: null, distanceM: null, durationS: null };
  const base = then ?? before;
  const changedWeight = before.weightKg !== (last[index - 1]?.weightKg ?? null);
  return {
    weightKg: changedWeight ? before.weightKg : base.weightKg,
    reps: base.reps, distanceM: base.distanceM, durationS: base.durationS,
  };
}

const usedBy: Record<Exercise['kind'], (keyof Values)[]> = {
  weight_reps: ['weightKg', 'reps'],
  reps: ['reps'],
  duration: ['durationS'],
  distance_duration: ['distanceM', 'durationS'],
};

/** Fills a set's blanks with the suggestion and ticks it. Returns null if there is nothing to record yet. */
export function completeSet(set: ActiveSet, suggestion: Values, kind: Exercise['kind']): ActiveSet | null {
  const filled = { ...set, done: true };
  const typed = usedBy[kind].some((field) => set[field] !== null);
  for (const field of usedBy[kind]) {
    // With a run, typing only the time must not bring back last week's distance
    if (kind === 'distance_duration' && typed) continue;
    filled[field] ??= suggestion[field];
  }
  const enough = kind === 'distance_duration'
    ? filled.distanceM !== null || filled.durationS !== null
    : kind === 'duration' ? filled.durationS !== null : filled.reps !== null;
  return enough ? filled : null;
}

export function describeSet(set: Values, exercise: Pick<Exercise, 'kind' | 'inMetres'>, units: Units): string {
  const reps = `${set.reps ?? 0} ${set.reps === 1 ? 'rep' : 'reps'}`;
  switch (exercise.kind) {
    case 'weight_reps':
      return set.weightKg === null ? reps : `${formatNumber(kgToUnit(set.weightKg, units.weightUnit), 2)} ${units.weightUnit} × ${set.reps ?? 0}`;
    case 'reps':
      return reps;
    case 'duration':
      return formatDuration(set.durationS ?? 0);
    case 'distance_duration': {
      const unit = distanceUnit(exercise, units);
      const distance = set.distanceM === null ? null : `${formatNumber(metresToUnit(set.distanceM, unit), 2)} ${unit}`;
      const time = set.durationS === null ? null : formatDuration(set.durationS);
      return distance && time ? `${distance} en ${time}` : distance ?? time ?? '';
    }
  }
}

/** What "better" means for each kind of exercise, as one number per workout. */
export function progressMetric(exercise: Pick<Exercise, 'kind' | 'inMetres'>, units: Units) {
  const max = (pick: (s: WorkoutSet) => number) => (sets: WorkoutSet[]) => Math.max(0, ...sets.map(pick));
  switch (exercise.kind) {
    case 'weight_reps':
      return {
        label: 'Serie más pesada', of: max((s) => (s.weightKg === null ? 0 : kgToUnit(s.weightKg, units.weightUnit))),
        format: (n: number) => `${formatNumber(n, 2)} ${units.weightUnit}`,
      };
    case 'reps':
      return { label: 'Más reps en una serie', of: max((s) => s.reps ?? 0), format: (n: number) => formatNumber(n) };
    case 'duration':
      return { label: 'Serie más larga', of: max((s) => s.durationS ?? 0), format: formatDuration };
    case 'distance_duration': {
      const unit = distanceUnit(exercise, units);
      return {
        label: 'Distancia por entrenamiento',
        of: (sets: WorkoutSet[]) => metresToUnit(sets.reduce((sum, s) => sum + (s.distanceM ?? 0), 0), unit),
        format: (n: number) => `${formatNumber(n, 2)} ${unit}`,
      };
    }
  }
}

/** Total weight moved in kg, without warm-ups. */
export const volumeKg = (w: Pick<Workout, 'exercises'>) =>
  w.exercises.flatMap((e) => e.sets).filter((s) => s.type !== 'warmup')
    .reduce((sum, s) => sum + (s.weightKg ?? 0) * (s.reps ?? 0), 0);

export const countSets = (w: Pick<Workout, 'exercises'>) => w.exercises.reduce((sum, e) => sum + e.sets.length, 0);

export const secondsOf = (w: Pick<Workout, 'startedAt' | 'finishedAt'>) =>
  (Date.parse(w.finishedAt) - Date.parse(w.startedAt)) / 1000;

/** Adds workouts still waiting on the phone to what the server knows about last time. */
export function withPending(last: LastSets, pending: Workout[]): LastSets {
  const merged = { ...last };
  for (const w of pending) {
    for (const e of w.exercises) {
      const known = merged[e.exerciseId];
      if (!known || known.workoutId === w.id || known.finishedAt < w.finishedAt) {
        merged[e.exerciseId] = { workoutId: w.id, finishedAt: w.finishedAt, sets: e.sets };
      }
    }
  }
  return merged;
}
