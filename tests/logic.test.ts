import { describe, expect, it } from 'vitest';
import { workoutSchema, type WorkoutSet } from '../shared/schemas.ts';
import { addDays, weekOf } from '../src/lib/days.ts';
import { describeAmount, kcalShares, nutritionFor, per100, search } from '../src/lib/nutrition.ts';
import {
  completeSet, describeSet, finishWorkout, newExercise, newSet, reopenWorkout, startWorkout, suggest, withPending,
} from '../src/lib/training.ts';
import { formatDuration, formatMinutes, kgToUnit, parseDecimal, parseDuration, typeDuration, unitToKg } from '../src/lib/units.ts';

const metric = { weightUnit: 'kg', distanceUnit: 'km' } as const;
const imperial = { weightUnit: 'lb', distanceUnit: 'mi' } as const;
const past = (over: Partial<WorkoutSet>): WorkoutSet =>
  ({ type: 'normal', weightKg: null, reps: null, distanceM: null, durationS: null, effort: null, note: '', ...over });

describe('units', () => {
  it('shows pounds exactly as they were typed', () => {
    for (const lb of [2.5, 45, 135, 187.5, 225, 315]) expect(kgToUnit(unitToKg(lb, 'lb'), 'lb')).toBe(lb);
  });
  it('reads decimals with a dot or a comma', () => {
    expect(['62.5', '62,5', '62.', '.5', '', 'abc', '1.2.3'].map(parseDecimal)).toEqual([62.5, 62.5, 62, 0.5, null, null, null]);
  });
  it('fills times from the right', () => {
    expect(['2', '25', '253', '2530', '12530'].map(typeDuration)).toEqual(['0:02', '0:25', '2:53', '25:30', '1:25:30']);
    // What the field holds after one more key on top of "2:53", and after a backspace
    expect(typeDuration('2:530')).toBe('25:30');
    expect(typeDuration('25:3')).toBe('2:53');
    expect(typeDuration('0:0')).toBe('');
    expect(parseDuration('25:30')).toBe(1530);
    expect(parseDuration('1:25:30')).toBe(5130);
    expect(parseDuration('0:90')).toBe(90);
    expect(parseDuration('')).toBeNull();
  });
  it('writes times', () => {
    expect([0, 95, 3725].map(formatDuration)).toEqual(['0:00', '1:35', '1:02:05']);
    expect([2700, 3600, 4320].map(formatMinutes)).toEqual(['45 min', '1 h', '1 h 12 min']);
  });
});

describe('days', () => {
  it('moves across months and starts weeks on Monday', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(weekOf('2026-12-13')).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
    expect(weekOf('2026-12-07')[0]).toBe('2026-12-07');
  });
});

describe('suggested numbers', () => {
  const last = [past({ weightKg: 80, reps: 8 }), past({ weightKg: 80, reps: 7 }), past({ weightKg: 75, reps: 8 })];
  const done = (weightKg: number, reps: number) => ({ ...newSet(), weightKg, reps, done: true });

  it('repeats last time', () => {
    const sets = [done(80, 8), newSet(), newSet()];
    expect(suggest(sets, 1, last)).toMatchObject({ weightKg: 80, reps: 7 });
    expect(suggest([newSet()], 0, last)).toMatchObject({ weightKg: 80, reps: 8 });
  });
  it('carries on with a new weight', () => {
    expect(suggest([done(85, 6), newSet()], 1, last)).toMatchObject({ weightKg: 85, reps: 7 });
  });
  it('repeats the set before when there is no last time', () => {
    expect(suggest([done(40, 12), newSet()], 1)).toMatchObject({ weightKg: 40, reps: 12 });
    expect(suggest([newSet(), newSet()], 1)).toMatchObject({ weightKg: null, reps: null });
  });
  it('are accepted by ticking, but never replace what was typed', () => {
    const suggestion = { weightKg: 80, reps: 8, distanceM: null, durationS: null };
    expect(completeSet(newSet(), suggestion, 'weight_reps')).toMatchObject({ weightKg: 80, reps: 8, done: true });
    expect(completeSet({ ...newSet(), reps: 10 }, suggestion, 'weight_reps')).toMatchObject({ weightKg: 80, reps: 10 });
    expect(completeSet({ ...newSet(), weightKg: 0 }, suggestion, 'weight_reps')).toMatchObject({ weightKg: 0 });
  });
  it('do not invent a distance when only the time was typed', () => {
    const suggestion = { weightKg: null, reps: null, distanceM: 5000, durationS: 1500 };
    expect(completeSet({ ...newSet(), durationS: 900 }, suggestion, 'distance_duration')).toMatchObject({ distanceM: null, durationS: 900 });
    expect(completeSet(newSet(), suggestion, 'distance_duration')).toMatchObject({ distanceM: 5000, durationS: 1500 });
  });
  it('cannot tick a set with nothing in it', () => {
    const nothing = { weightKg: null, reps: null, distanceM: null, durationS: null };
    for (const kind of ['weight_reps', 'reps', 'duration', 'distance_duration'] as const) {
      expect(completeSet(newSet(), nothing, kind)).toBeNull();
    }
  });
});

describe('finishing', () => {
  const start = new Date('2026-01-10T10:00:00Z');
  const active = () => {
    const bench = newExercise({ id: 'bench-press', kind: 'weight_reps' });
    bench.sets[0] = { ...bench.sets[0]!, weightKg: 80, reps: 8, done: true };
    bench.sets[1] = { ...bench.sets[1]!, weightKg: 80, reps: 8 };
    return { ...startWorkout(start), exercises: [bench, newExercise({ id: 'squat', kind: 'weight_reps' })] };
  };

  it('keeps ticked sets only, in a form the server accepts', () => {
    const w = finishWorkout({ ...active(), name: '   ' }, new Date('2026-01-10T11:00:00Z'))!;
    expect(w.exercises).toEqual([{ exerciseId: 'bench-press', note: '', sets: [past({ weightKg: 80, reps: 8 })] }]);
    expect(workoutSchema.safeParse(w).success).toBe(true);
  });
  it('gives nothing when no set was ticked', () => {
    expect(finishWorkout(startWorkout(start), start)).toBeNull();
  });
  it('survives a phone clock that moved back', () => {
    expect(workoutSchema.safeParse(finishWorkout(active(), new Date('2026-01-10T09:00:00Z'))).success).toBe(true);
  });
  it('keeps the original time when a finished workout is corrected', () => {
    const w = finishWorkout(active(), new Date('2026-01-10T11:00:00Z'))!;
    expect(finishWorkout(reopenWorkout(w), new Date('2026-02-01T09:00:00Z'))).toEqual(w);
  });
  it('uses a workout still on the phone as last time', () => {
    const w = finishWorkout(active(), new Date('2026-01-10T11:00:00Z'))!;
    const server = { 'bench-press': { workoutId: 'old', finishedAt: '2026-01-05T11:00:00.000Z', sets: [past({ weightKg: 70, reps: 8 })] } };
    expect(withPending(server, [w])['bench-press']!.sets[0]!.weightKg).toBe(80);
    const newer = { 'bench-press': { ...server['bench-press'], finishedAt: '2026-01-20T11:00:00.000Z' } };
    expect(withPending(newer, [w])['bench-press']!.sets[0]!.weightKg).toBe(70);
  });
});

it('describes sets in the units the user chose', () => {
  expect(describeSet(past({ weightKg: 62.5, reps: 8 }), { kind: 'weight_reps', inMetres: false }, metric)).toBe('62.5 kg × 8');
  expect(describeSet(past({ weightKg: unitToKg(135, 'lb'), reps: 5 }), { kind: 'weight_reps', inMetres: false }, imperial)).toBe('135 lb × 5');
  expect(describeSet(past({ distanceM: 5000, durationS: 1530 }), { kind: 'distance_duration', inMetres: false }, metric)).toBe('5 km in 25:30');
  expect(describeSet(past({ distanceM: 2000 }), { kind: 'distance_duration', inMetres: true }, imperial)).toBe('2,000 m');
  expect(describeSet(past({ reps: 1 }), { kind: 'reps', inMetres: false }, metric)).toBe('1 rep');
});

describe('nutrition', () => {
  it('converts labels to 100 g and back', () => {
    const scoop = { kcal: 114, protein: 23.4, carbs: 2.4, fat: 1.5 };
    expect(nutritionFor(per100(scoop, 30), 30)).toEqual(scoop);
  });
  it('splits calories so the parts add up to the total', () => {
    const add = (s: ReturnType<typeof kcalShares>) => s.protein + s.carbs + s.fat + s.other;
    const egg = { kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5 };
    expect(kcalShares(egg).other).toBe(0);
    expect(add(kcalShares(egg))).toBeCloseTo(143);
    const beer = { kcal: 142, protein: 1.6, carbs: 12, fat: 0 };
    expect(kcalShares(beer).other).toBeGreaterThan(80);
    expect(add(kcalShares(beer))).toBeCloseTo(142);
    expect(kcalShares({ kcal: 300, protein: 0, carbs: 0, fat: 0 })).toEqual({ protein: 0, carbs: 0, fat: 0, other: 300 });
    expect(add(kcalShares({ kcal: 0, protein: 0, carbs: 0, fat: 0 }))).toBe(0);
  });
  it('describes amounts in servings when they fit', () => {
    const egg = { servingName: 'egg', servingGrams: 55 };
    expect([55, 110, 82.5, 70].map((g) => describeAmount(g, egg))).toEqual(['1 egg, 55 g', '2 × egg, 110 g', '1.5 × egg, 82.5 g', '70 g']);
  });
  it('finds foods whatever the word order or accents', () => {
    const foods = ['Chicken breast, cooked', 'Breast of duck', 'Jamón ibérico', 'Egg white', 'Egg'].map((name) => ({ name }));
    expect(search(foods, 'breast chicken').map((f) => f.name)).toEqual(['Chicken breast, cooked']);
    expect(search(foods, 'jamon').map((f) => f.name)).toEqual(['Jamón ibérico']);
    expect(search(foods, 'egg').map((f) => f.name)).toEqual(['Egg', 'Egg white']);
  });
});
