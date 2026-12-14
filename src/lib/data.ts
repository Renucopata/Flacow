/** Everything the screens read from and write to the server, with a copy kept on the phone for bad signal. */
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryCache, QueryClient, useInfiniteQuery, useQuery, type Query } from '@tanstack/react-query';
import { del, get, set } from 'idb-keyval';
import { createContext, useContext, useMemo } from 'react';
import type {
  Exercise, ExerciseHistory, ExerciseInput, FoodEntry, FoodInput, LastSets, Library, Me, Profile, Routine, Workout, WorkoutPage,
} from '../../shared/schemas.ts';
import { api, ApiError } from './api.ts';
import { dropPending, enqueue, getPending, useLocal, type Pending } from './local.ts';
import { withPending } from './training.ts';

const MONTH = 30 * 24 * 60 * 60 * 1000;

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      // The session ended: back to sign in
      if (error instanceof ApiError && error.status === 401) queryClient.setQueryData(['me'], null);
    },
  }),
  defaultOptions: {
    queries: {
      // Not a number of days: browser timers overflow after 24 and would throw everything away at once
      gcTime: Infinity,
      staleTime: 30_000,
      networkMode: 'always',
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    },
  },
});

export const persistOptions = {
  persister: createAsyncStoragePersister({ key: 'cache', storage: { getItem: (k) => get(k), setItem: set, removeItem: del } }),
  maxAge: MONTH,
  dehydrateOptions: {
    // The default leaves out anything whose last refresh failed, which is exactly what is needed without signal
    shouldDehydrateQuery: ({ state }: Query) => state.data !== undefined && state.dataUpdatedAt > Date.now() - MONTH,
  },
  // Raise when the shape of stored data changes
  buster: '1',
};

const refresh = (...keys: string[]) => Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));

/** After a workout or exercise uploads. */
export const refreshTraining = () => refresh('library', 'last-sets', 'workouts', 'workout', 'history');

// ---------------------------------------------------------------- Account

export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: () => api<Me>('GET', '/me').catch((error) => {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }),
  });

/** Filled by the app once someone is signed in. Every screen behind the sign-in can rely on it. */
export const ProfileContext = createContext<Profile | null>(null);
export const useProfile = (): Profile => useContext(ProfileContext)!;

export const sendCode = (email: string) => api('POST', '/auth/email-otp/send-verification-otp', { email, type: 'sign-in' });

export async function signIn(email: string, otp: string) {
  await api('POST', '/auth/sign-in/email-otp', { email, otp });
  // Never show the previous user's data, not even for a moment
  queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
  await queryClient.invalidateQueries({ queryKey: ['me'] });
}

export async function signOut() {
  await api('POST', '/auth/sign-out', {});
  forgetUser();
}

export async function deleteAccount() {
  await api('DELETE', '/me');
  const { userId } = useLocal.getState();
  useLocal.setState(({ active, outbox }) => ({
    active: Object.fromEntries(Object.entries(active).filter(([id]) => id !== userId)),
    outbox: outbox.filter((p) => p.userId !== userId),
  }));
  forgetUser();
}

function forgetUser() {
  queryClient.setQueryData(['me'], null);
  queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
}

export async function saveProfile(profile: Profile) {
  await api('PUT', '/profile', profile);
  queryClient.setQueryData<Me | null>(['me'], (me) => me && { ...me, profile });
}

// ---------------------------------------------------------------- Training

const isWorkout = (p: Pending): p is Pending & { kind: 'workout' } => p.kind === 'workout';
const isExercise = (p: Pending): p is Pending & { kind: 'exercise' } => p.kind === 'exercise';

/** Finished on this phone, not yet on the server. Newest first. */
export function usePendingWorkouts() {
  const outbox = useLocal((s) => s.outbox);
  const userId = useLocal((s) => s.userId);
  return useMemo(() => outbox.filter((p) => p.userId === userId).filter(isWorkout).reverse(), [outbox, userId]);
}

export function useLibrary() {
  const { data } = useQuery({ queryKey: ['library'], queryFn: () => api<Library>('GET', '/library'), staleTime: 5 * 60_000 });
  const outbox = useLocal((s) => s.outbox);
  const userId = useLocal((s) => s.userId);
  return useMemo(() => {
    const known = data?.exercises ?? [];
    const waiting: Exercise[] = outbox.filter((p) => p.userId === userId).filter(isExercise)
      .filter((p) => !known.some((e) => e.id === p.data.id))
      .map((p) => ({ ...p.data, inMetres: false, custom: true }));
    const exercises = [...waiting, ...known].sort((a, b) => a.name.localeCompare(b.name));
    const foods = data?.foods ?? [];
    return {
      ready: data !== undefined,
      exercises,
      foods,
      exerciseById: new Map(exercises.map((e) => [e.id, e])),
      foodById: new Map(foods.map((f) => [f.id, f])),
    };
  }, [data, outbox, userId]);
}

/** Works without signal: the exercise goes out before the workout that uses it. */
export function createExercise(input: ExerciseInput): Exercise {
  enqueue({ kind: 'exercise', data: input });
  return { ...input, inMetres: false, custom: true };
}

export function useLastSets(): LastSets {
  const { data } = useQuery({ queryKey: ['last-sets'], queryFn: () => api<LastSets>('GET', '/last-sets') });
  const pending = usePendingWorkouts();
  return useMemo(() => withPending(data ?? {}, pending.map((p) => p.data)), [data, pending]);
}

export const useRoutines = () => useQuery({ queryKey: ['routines'], queryFn: () => api<Routine[]>('GET', '/routines') });

export async function saveRoutine(routine: Routine) {
  await api('PUT', `/routines/${routine.id}`, routine);
  await refresh('routines');
}

export async function deleteRoutine(id: string) {
  await api('DELETE', `/routines/${id}`);
  await refresh('routines');
}

export function useWorkouts() {
  const query = useInfiniteQuery({
    queryKey: ['workouts'],
    queryFn: ({ pageParam }) => api<WorkoutPage>('GET', `/workouts?cursor=${encodeURIComponent(pageParam)}`),
    initialPageParam: '',
    getNextPageParam: (page) => page.nextCursor,
  });
  const pending = usePendingWorkouts();
  const workouts = useMemo(() => {
    const waiting = pending.map((p) => p.data);
    const saved = query.data?.pages.flatMap((p) => p.workouts) ?? [];
    return [...waiting, ...saved.filter((w) => !waiting.some((p) => p.id === w.id))]
      .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
  }, [query.data, pending]);
  return { ...query, workouts };
}

export function useWorkout(id: string) {
  const pending = usePendingWorkouts().find((p) => p.data.id === id);
  const query = useQuery({
    queryKey: ['workout', id],
    queryFn: () => api<Workout>('GET', `/workouts/${id}`),
    enabled: !pending,
    // The list already has it, so it opens at once
    placeholderData: () => queryClient.getQueryData<{ pages: WorkoutPage[] }>(['workouts'])?.pages
      .flatMap((p) => p.workouts).find((w) => w.id === id),
  });
  return { workout: pending?.data ?? query.data, pending, error: pending ? null : query.error };
}

export async function deleteWorkout(id: string) {
  // It may exist in both places when a correction is waiting to upload
  await api('DELETE', `/workouts/${id}`);
  if (getPending().some((p) => p.data.id === id)) dropPending(id);
  queryClient.removeQueries({ queryKey: ['workout', id] });
  await refresh('workouts', 'last-sets', 'history');
}

export const useExerciseHistory = (id: string) =>
  useQuery({ queryKey: ['history', id], queryFn: () => api<ExerciseHistory>('GET', `/exercises/${id}/history`) });

// ---------------------------------------------------------------- Food

export const useFoodLog = (day: string) =>
  useQuery({ queryKey: ['food-log', day], queryFn: () => api<FoodEntry[]>('GET', `/food-log?day=${day}`) });

export const useRecentFoods = () =>
  useQuery({ queryKey: ['recent-foods'], queryFn: () => api<FoodEntry[]>('GET', '/food-log/recent') });

/** Shows the change at once and takes it back if the server cannot be reached. */
async function changeLog(day: string, change: (entries: FoodEntry[]) => FoodEntry[], send: () => Promise<unknown>) {
  const queryKey = ['food-log', day];
  await queryClient.cancelQueries({ queryKey });
  const before = queryClient.getQueryData<FoodEntry[]>(queryKey);
  if (before) queryClient.setQueryData(queryKey, change(before));
  try {
    await send();
  } catch (error) {
    queryClient.setQueryData(queryKey, before);
    throw error;
  } finally {
    void queryClient.invalidateQueries({ queryKey });
    void refresh('recent-foods');
  }
}

export const saveEntry = (entry: FoodEntry) =>
  changeLog(
    entry.day,
    (entries) => (entries.some((e) => e.id === entry.id) ? entries.map((e) => (e.id === entry.id ? entry : e)) : [...entries, entry]),
    () => api('PUT', `/food-log/${entry.id}`, entry),
  );

export const deleteEntry = (entry: FoodEntry) =>
  changeLog(entry.day, (entries) => entries.filter((e) => e.id !== entry.id), () => api('DELETE', `/food-log/${entry.id}`));

export async function saveFood(food: FoodInput) {
  await api('PUT', `/foods/${food.id}`, food);
  await refresh('library');
}

export async function deleteFood(id: string) {
  await api('DELETE', `/foods/${id}`);
  await refresh('library');
}
