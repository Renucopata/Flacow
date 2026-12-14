/**
 * Everything that must survive bad signal, a locked phone or a closed browser:
 * the workout in progress, and finished work still waiting to upload.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ExerciseInput, Workout } from '../../shared/schemas.ts';
import { api, ApiError } from './api.ts';
import type { ActiveWorkout } from './training.ts';

export type Pending = { userId: string; failed: string | null } & (
  | { kind: 'exercise'; data: ExerciseInput }
  | { kind: 'workout'; data: Workout }
);

type Local = {
  userId: string | null;
  /** By user, so signing in as someone else on the same phone never mixes workouts */
  active: Record<string, ActiveWorkout | null>;
  outbox: Pending[];
};

export const useLocal = create<Local>()(
  persist((): Local => ({ userId: null, active: {}, outbox: [] }), {
    name: 'training',
    version: 1,
    partialize: ({ active, outbox }) => ({ active, outbox }) as Local,
  }),
);

export const setUser = (userId: string | null) => useLocal.setState({ userId });

// ---------------------------------------------------------------- Workout in progress

export const useActive = () => useLocal((s) => (s.userId ? s.active[s.userId] ?? null : null));

export function getActive(): ActiveWorkout | null {
  const { userId, active } = useLocal.getState();
  return userId ? active[userId] ?? null : null;
}

export function setActive(workout: ActiveWorkout | null) {
  const { userId, active } = useLocal.getState();
  if (userId) useLocal.setState({ active: { ...active, [userId]: workout } });
}

export function updateActive(change: (workout: ActiveWorkout) => ActiveWorkout) {
  const current = getActive();
  if (current) setActive(change(current));
}

// ---------------------------------------------------------------- Outbox

const mine = (s: Local) => s.outbox.filter((p) => p.userId === s.userId);
export const getPending = () => mine(useLocal.getState());

type NewPending = { kind: 'exercise'; data: ExerciseInput } | { kind: 'workout'; data: Workout };

export function enqueue(item: NewPending) {
  const { userId, outbox } = useLocal.getState();
  if (!userId) return;
  const rest = outbox.filter((p) => p.data.id !== item.data.id);
  useLocal.setState({ outbox: [...rest, { ...item, userId, failed: null }] });
  void flush();
}

export const dropPending = (id: string) =>
  useLocal.setState(({ outbox }) => ({ outbox: outbox.filter((p) => p.data.id !== id) }));

let refresh: () => Promise<unknown> = async () => {};
let flushing = false;

/** Sends what is waiting, oldest first. Every upload can be repeated safely, so when in doubt it tries again. */
export async function flush({ retryFailed = false } = {}) {
  if (flushing) return;
  flushing = true;
  const sent: Pending[] = [];
  try {
    for (const item of getPending()) {
      if (item.failed && !retryFailed) continue;
      try {
        await api('PUT', `/${item.kind}s/${item.data.id}`, item.data);
        sent.push(item);
      } catch (error) {
        const refused = error instanceof ApiError && error.status >= 400 && error.status < 500 && ![401, 408, 429].includes(error.status);
        if (!refused) break;
        // Keep it: the data is the user's, even if the server did not accept it
        const failed = error.message;
        useLocal.setState(({ outbox }) => ({ outbox: outbox.map((p) => (p === item ? { ...p, failed } : p)) }));
      }
    }
    if (sent.length) {
      // Load the fresh lists first, so nothing disappears from the screen in between
      await refresh().catch(() => {});
      useLocal.setState(({ outbox }) => ({ outbox: outbox.filter((p) => !sent.includes(p)) }));
    }
  } finally {
    flushing = false;
  }
  // Something was added or corrected while sending
  if (sent.length && getPending().some((p) => !p.failed)) void flush();
}

export function startSync(onSent: () => Promise<unknown>) {
  refresh = onSent;
  const tryNow = () => void flush();
  const onVisible = () => { if (document.visibilityState === 'visible') tryNow(); };
  window.addEventListener('online', tryNow);
  document.addEventListener('visibilitychange', onVisible);
  // Phones often claim to be online in a basement gym, so the event alone is not enough
  const timer = setInterval(() => { if (getPending().some((p) => !p.failed)) tryNow(); }, 30_000);
  void flush({ retryFailed: true });
  return () => {
    window.removeEventListener('online', tryNow);
    document.removeEventListener('visibilitychange', onVisible);
    clearInterval(timer);
  };
}
