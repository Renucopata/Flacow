/** The shape of everything that travels between the phone and the server. */
import { z } from 'zod';

/** Weights are always stored in kg, distances in metres and times in seconds. */

export const exerciseKinds = ['weight_reps', 'reps', 'duration', 'distance_duration'] as const;
export type ExerciseKind = (typeof exerciseKinds)[number];

export const muscles = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Cardio', 'Full body'] as const;
export type Muscle = (typeof muscles)[number];
/** What people read. The values above are what is stored. */
export const muscleNames: Record<Muscle, string> = {
  Chest: 'Pecho', Back: 'Espalda', Shoulders: 'Hombros', Arms: 'Brazos', Legs: 'Piernas', Core: 'Abdomen', Cardio: 'Cardio', 'Full body': 'Cuerpo completo',
};

export const setTypes = ['normal', 'warmup', 'drop', 'failure'] as const;
export type SetType = (typeof setTypes)[number];

export const meals = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type Meal = (typeof meals)[number];

const id = z.uuid();
const libraryId = z.string().min(1).max(64);
const name = z.string().trim().min(1).max(80);
const note = z.string().max(500);
const nullableNumber = (max: number) => z.number().min(0).max(max).nullable();
const instant = z.iso.datetime();
const day = z.iso.date();

export const profileSchema = z.object({
  name: z.string().trim().min(1).max(40),
  weightUnit: z.enum(['kg', 'lb']),
  distanceUnit: z.enum(['km', 'mi']),
  kcalTarget: z.int().min(500).max(15000).nullable(),
  proteinTarget: z.int().min(0).max(1000).nullable(),
  carbsTarget: z.int().min(0).max(2000).nullable(),
  fatTarget: z.int().min(0).max(1000).nullable(),
});
export type Profile = z.infer<typeof profileSchema>;

export const exerciseInputSchema = z.object({
  id,
  name,
  kind: z.enum(exerciseKinds),
  muscle: z.enum(muscles),
});
export type ExerciseInput = z.infer<typeof exerciseInputSchema>;
export type Exercise = Omit<ExerciseInput, 'id'> & {
  id: string;
  /** Logged in metres whatever the user's distance unit is (rowing, sled) */
  inMetres: boolean;
  custom: boolean;
};

export const routineSchema = z.object({
  id,
  name,
  position: z.int().min(0).max(10000),
  exercises: z
    .array(
      z.object({
        exerciseId: libraryId,
        sets: z.int().min(1).max(20),
        restSeconds: z.int().min(0).max(900),
        note,
      }),
    )
    .min(1)
    .max(40),
});
export type Routine = z.infer<typeof routineSchema>;
export type RoutineExercise = Routine['exercises'][number];

export const workoutSetSchema = z.object({
  type: z.enum(setTypes),
  weightKg: nullableNumber(2000),
  reps: z.int().min(0).max(10000).nullable(),
  distanceM: nullableNumber(1_000_000),
  durationS: z.int().min(0).max(360_000).nullable(),
  /** Effort from 1 to 10 (RPE) */
  effort: z.number().min(1).max(10).nullable(),
  note,
});
export type WorkoutSet = z.infer<typeof workoutSetSchema>;

export const workoutSchema = z
  .object({
    id,
    routineId: id.nullable(),
    name,
    note,
    startedAt: instant,
    finishedAt: instant,
    exercises: z
      .array(
        z.object({
          exerciseId: libraryId,
          note,
          sets: z.array(workoutSetSchema).min(1).max(100),
        }),
      )
      .min(1)
      .max(60),
  })
  .refine((w) => w.finishedAt >= w.startedAt, { error: 'Un entrenamiento no puede terminar antes de empezar' });
export type Workout = z.infer<typeof workoutSchema>;

export type WorkoutPage = { workouts: Workout[]; nextCursor: string | null };

/** What the user did the last time, by exercise id. */
export type LastSets = Record<string, { workoutId: string; finishedAt: string; sets: WorkoutSet[] }>;

export type ExerciseHistory = { workoutId: string; workoutName: string; finishedAt: string; sets: WorkoutSet[] }[];

const nutrition = {
  kcal: z.number().min(0).max(20000),
  protein: z.number().min(0).max(2000),
  carbs: z.number().min(0).max(2000),
  fat: z.number().min(0).max(2000),
};

/** Nutrition values are per 100 g (or 100 ml). */
export const foodInputSchema = z.object({
  id,
  name,
  ...nutrition,
  servingName: z.string().trim().max(30).nullable(),
  servingGrams: z.number().positive().max(5000).nullable(),
});
export type FoodInput = z.infer<typeof foodInputSchema>;
export type Food = Omit<FoodInput, 'id'> & { id: string; custom: boolean };

/** Holds a copy of the nutrition, so editing a food never rewrites past days. */
export const foodEntrySchema = z.object({
  id,
  day,
  meal: z.enum(meals),
  foodId: libraryId.nullable(),
  name,
  grams: z.number().positive().max(10000).nullable(),
  ...nutrition,
});
export type FoodEntry = z.infer<typeof foodEntrySchema>;

export type Library = { exercises: Exercise[]; foods: Food[] };
export type Me = { email: string; userId: string; profile: Profile | null };
