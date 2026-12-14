import type { RoutineExercise } from '../../../shared/schemas.ts';

/** Offered to people who have no routine yet. Ids come from server/db/seed/exercises.ts. */
export const starters: { name: string; exercises: [exerciseId: string, sets: number][] }[] = [
  { name: 'Cuerpo completo', exercises: [['squat', 3], ['bench-press', 3], ['barbell-row', 3], ['overhead-press', 2], ['plank', 2]] },
  { name: 'Empuje', exercises: [['bench-press', 4], ['overhead-press', 3], ['incline-dumbbell-press', 3], ['lateral-raise', 3], ['triceps-pushdown', 3]] },
  { name: 'Tirón', exercises: [['deadlift', 3], ['lat-pulldown', 3], ['seated-cable-row', 3], ['face-pull', 3], ['dumbbell-curl', 3]] },
  { name: 'Piernas', exercises: [['squat', 4], ['romanian-deadlift', 3], ['leg-press', 3], ['lying-leg-curl', 3], ['standing-calf-raise', 4]] },
];

export const starterExercises = (name: string | null): RoutineExercise[] =>
  starters.find((s) => s.name === name)?.exercises.map(([exerciseId, sets]) => ({ exerciseId, sets, restSeconds: 90, note: '' })) ?? [];
