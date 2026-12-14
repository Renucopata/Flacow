import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.ts';
import { perEmailLimit } from '../server/auth.ts';
import { CLIENT_IP_HEADER } from '../server/client-ip.ts';
import type { Config } from '../server/config.ts';
import { openPostgres, type Db } from '../server/db/client.ts';
import { openEmbedded } from '../server/db/embedded.ts';
import { setupPostgres } from '../server/db/setup.ts';
import type { FoodEntry, LastSets, Library, Me, Profile, Workout, WorkoutPage, WorkoutSet } from '../shared/schemas.ts';

const ORIGIN = 'https://app.test';
const config: Config = {
  dev: false, port: 0, appUrl: ORIGIN, authSecret: 'x'.repeat(40), databaseUrl: undefined,
  smtpUrl: undefined, mailFrom: 'test@app.test', trustProxy: false,
};

const codes = new Map<string, string>();
let app: ReturnType<typeof createApp>;
let db: Db;

beforeAll(async () => {
  // Set TEST_DATABASE_URL to an empty database to run the same tests on a real Postgres
  const url = process.env.TEST_DATABASE_URL;
  if (url) await setupPostgres(url);
  db = url ? openPostgres(url).db : await openEmbedded();
  app = createApp(db, config, async (email, code) => {
    if (email.startsWith('bounce')) throw new Error('mail server down');
    codes.set(email, code);
  });
}, 60_000);

type Call = (method: string, path: string, body?: unknown) => Promise<Response>;

const call = (cookie = ''): Call => async (method, path, body) =>
  app.request(`${ORIGIN}${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: ORIGIN, cookie, [CLIENT_IP_HEADER]: '10.0.0.1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

async function signIn(email: string): Promise<Call> {
  const anonymous = call();
  expect((await anonymous('POST', '/api/auth/email-otp/send-verification-otp', { email, type: 'sign-in' })).status).toBe(200);
  const response = await anonymous('POST', '/api/auth/sign-in/email-otp', { email, otp: codes.get(email) });
  expect(response.status).toBe(200);
  return call(response.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '));
}

const set = (over: Partial<WorkoutSet> = {}): WorkoutSet =>
  ({ type: 'normal', weightKg: 80, reps: 8, distanceM: null, durationS: null, effort: null, note: '', ...over });

const workout = (over: Partial<Workout> = {}): Workout => ({
  id: crypto.randomUUID(), routineId: null, name: 'Push day', note: '',
  startedAt: '2026-01-10T10:00:00.000Z', finishedAt: '2026-01-10T11:00:00.000Z',
  exercises: [{ exerciseId: 'bench-press', note: '', sets: [set(), set({ reps: 7 })] }],
  ...over,
});

const profile: Profile = {
  name: 'Ana', weightUnit: 'kg', distanceUnit: 'km', kcalTarget: null, proteinTarget: null, carbsTarget: null, fatTarget: null,
};

const entry = (over: Partial<FoodEntry> = {}): FoodEntry => ({
  id: crypto.randomUUID(), day: '2026-01-10', meal: 'lunch', foodId: 'egg', name: 'Egg', grams: 110,
  kcal: 157, protein: 13.9, carbs: 0.8, fat: 10.5, ...over,
});

const json = async <T>(response: Response | Promise<Response>) => (await (await response).json()) as T;

describe('sign in', () => {
  it('refuses everything without a session', async () => {
    for (const path of ['/api/me', '/api/library', '/api/workouts', '/api/routines', '/api/food-log?day=2026-01-10']) {
      expect((await call()('GET', path)).status).toBe(401);
    }
  });

  it('never exposes codes outside development', async () => {
    expect((await call()('GET', '/api/dev/code?email=a@b.c')).status).toBe(401);
  });

  it('refuses a wrong code and stops accepting guesses', async () => {
    const email = 'guess@test.dev';
    const anonymous = call();
    await anonymous('POST', '/api/auth/email-otp/send-verification-otp', { email, type: 'sign-in' });
    const right = codes.get(email)!;
    const wrong = right === '000000' ? '111111' : '000000';
    for (let i = 0; i < 6; i++) {
      expect((await anonymous('POST', '/api/auth/sign-in/email-otp', { email, otp: wrong })).ok).toBe(false);
    }
    expect((await anonymous('POST', '/api/auth/sign-in/email-otp', { email, otp: right })).ok).toBe(false);
  });

  it('limits how many codes one inbox can receive, even when they arrive together', async () => {
    let now = 5_000;
    const allow = perEmailLimit(db, 2, 1000, () => now);
    const together = await Promise.all([allow('a'), allow('a'), allow('a'), allow('b')]);
    expect(together.filter(Boolean)).toHaveLength(3);
    expect([await allow('a'), await allow('b')]).toEqual([false, true]);
    now += 1000;
    expect(await allow('a')).toBe(true);
  });

  it('says so when the code could not be sent', async () => {
    const send = (email: string) => call()('POST', '/api/auth/email-otp/send-verification-otp', { email, type: 'sign-in' });
    const bounced = await send('Bounce@test.dev');
    expect(bounced.status).toBe(502);
    expect(await json(bounced)).toEqual({ error: 'No pudimos enviar el correo. Inténtalo de nuevo en un momento.' });
    for (let i = 0; i < 5; i++) expect((await send('often@test.dev')).status).toBe(200);
    expect((await send('often@test.dev')).status).toBe(429);
  });

  it('only takes sign-ins from pages of the address being visited', async () => {
    const from = async (origin: string, host: string) => (await app.request(`https://${host}/api/auth/email-otp/send-verification-otp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: 'a=b', origin, host, [CLIENT_IP_HEADER]: '10.0.0.2' },
      body: JSON.stringify({ email: 'origin@test.dev', type: 'sign-in' }),
    })).status;
    expect(await from('https://other.test', 'other.test')).toBe(200);
    expect(await from('https://evil.test', 'other.test')).toBe(403);
  });

  it('creates the profile after the first sign in', async () => {
    const ana = await signIn('ana@test.dev');
    expect(await json<Me>(ana('GET', '/api/me'))).toMatchObject({ email: 'ana@test.dev', profile: null });
    expect((await ana('PUT', '/api/profile', profile)).status).toBe(200);
    expect((await json<Me>(ana('GET', '/api/me'))).profile).toEqual(profile);
    expect((await ana('PUT', '/api/profile', { ...profile, weightUnit: 'stone' })).status).toBe(400);
  });
});

describe('workouts', () => {
  it('returns what was sent, and sending it twice leaves one copy', async () => {
    const user = await signIn('twice@test.dev');
    const run = { exerciseId: 'run', note: 'Easy', sets: [set({ weightKg: null, reps: null, distanceM: 5000, durationS: 1530, effort: 6.5 })] };
    const w = workout({ exercises: [...workout().exercises, run] });
    expect((await user('PUT', `/api/workouts/${w.id}`, w)).status).toBe(200);
    expect((await user('PUT', `/api/workouts/${w.id}`, w)).status).toBe(200);
    const page = await json<WorkoutPage>(user('GET', '/api/workouts'));
    expect(page).toEqual({ workouts: [w], nextCursor: null });
  });

  it('pages through a long history without gaps or repeats', async () => {
    const user = await signIn('pages@test.dev');
    const ids = new Set<string>();
    for (let i = 0; i < 45; i++) {
      // Several share a finish time, which is where a time-only cursor would skip some
      const finishedAt = new Date(Date.UTC(2026, 0, 1 + Math.floor(i / 5), 12)).toISOString();
      const w = workout({ startedAt: '2025-12-31T10:00:00.000Z', finishedAt });
      ids.add(w.id);
      await user('PUT', `/api/workouts/${w.id}`, w);
    }
    const seen: string[] = [];
    let cursor: string | null = '';
    while (cursor !== null) {
      const page: WorkoutPage = await json(user('GET', `/api/workouts?cursor=${encodeURIComponent(cursor)}`));
      seen.push(...page.workouts.map((w) => w.id));
      cursor = page.nextCursor;
    }
    expect(seen).toHaveLength(45);
    expect(new Set(seen)).toEqual(ids);
  });

  it('knows the last sets per exercise, whatever order workouts arrive in', async () => {
    const user = await signIn('last@test.dev');
    const newer = workout({ startedAt: '2026-01-12T10:00:00.000Z', finishedAt: '2026-01-12T11:00:00.000Z', exercises: [{ exerciseId: 'bench-press', note: '', sets: [set({ weightKg: 85 })] }] });
    const older = workout();
    await user('PUT', `/api/workouts/${newer.id}`, newer);
    await user('PUT', `/api/workouts/${older.id}`, older);
    const last = await json<LastSets>(user('GET', '/api/last-sets'));
    expect(last['bench-press']).toEqual({ workoutId: newer.id, finishedAt: newer.finishedAt, sets: [set({ weightKg: 85 })] });
    expect(await json<unknown[]>(user('GET', '/api/exercises/bench-press/history'))).toHaveLength(2);
  });

  it('refuses nonsense', async () => {
    const user = await signIn('bad@test.dev');
    const cases = [
      workout({ exercises: [] }),
      workout({ exercises: [{ exerciseId: 'no-such-exercise', note: '', sets: [set()] }] }),
      workout({ exercises: [{ exerciseId: 'squat', note: '', sets: [set({ weightKg: -5 })] }] }),
      workout({ startedAt: '2026-02-01T10:00:00.000Z' }),
    ];
    for (const w of cases) expect((await user('PUT', `/api/workouts/${w.id}`, w)).status).toBe(400);
    expect((await user('PUT', `/api/workouts/${crypto.randomUUID()}`, workout())).status).toBe(400);
  });
});

describe('one user cannot reach another', () => {
  it('across workouts, routines, exercises, foods and the food log', async () => {
    const owner = await signIn('owner@test.dev');
    const other = await signIn('other@test.dev');

    const exercise = { id: crypto.randomUUID(), name: 'Zercher squat', kind: 'weight_reps', muscle: 'Legs' };
    const food = { id: crypto.randomUUID(), name: 'Gran stew', kcal: 120, protein: 9, carbs: 10, fat: 5, servingName: null, servingGrams: null };
    const w = workout();
    const routine = { id: crypto.randomUUID(), name: 'Push', position: 0, exercises: [{ exerciseId: 'bench-press', sets: 3, restSeconds: 90, note: '' }] };
    const e = entry();
    const things = [['exercises', exercise], ['foods', food], ['workouts', w], ['routines', routine], ['food-log', e]] as const;
    for (const [path, thing] of things) expect((await owner('PUT', `/api/${path}/${thing.id}`, thing)).status).toBe(200);

    // Overwriting
    for (const [path, thing] of things) {
      expect((await other('PUT', `/api/${path}/${thing.id}`, { ...thing, name: 'Stolen' })).status).toBe(404);
    }
    // Reading
    expect((await other('GET', `/api/workouts/${w.id}`)).status).toBe(404);
    expect(await json(other('GET', '/api/exercises/bench-press/history'))).toEqual([]);
    expect(await json(other('GET', '/api/last-sets'))).toEqual({});
    expect(await json(other('GET', '/api/routines'))).toEqual([]);
    expect(await json(other('GET', '/api/food-log?day=2026-01-10'))).toEqual([]);
    expect(await json(other('GET', '/api/food-log/recent'))).toEqual([]);
    const library = await json<Library>(other('GET', '/api/library'));
    expect([...library.exercises, ...library.foods].filter((x) => x.custom)).toEqual([]);
    // Pointing at someone else's exercise
    const sneaky = workout({ exercises: [{ exerciseId: exercise.id, note: '', sets: [set()] }] });
    expect((await other('PUT', `/api/workouts/${sneaky.id}`, sneaky)).status).toBe(400);
    // Deleting
    for (const path of ['foods', 'workouts', 'routines', 'food-log'] as const) {
      await other('DELETE', `/api/${path}/${things.find(([p]) => p === path)![1].id}`);
    }
    expect(await json(owner('GET', `/api/workouts/${w.id}`))).toEqual(w);
    expect(await json(owner('GET', '/api/routines'))).toEqual([routine]);
    expect(await json(owner('GET', '/api/food-log?day=2026-01-10'))).toEqual([e]);
    expect((await json<Library>(owner('GET', '/api/library'))).foods.filter((f) => f.custom)).toEqual([{ ...food, custom: true }]);
  });

  it('nobody can change the built-in exercises and foods', async () => {
    const user = await signIn('builtin@test.dev');
    expect((await user('DELETE', '/api/foods/egg')).status).toBe(200);
    expect((await json<Library>(user('GET', '/api/library'))).foods.some((f) => f.id === 'egg')).toBe(true);
  });
});

describe('food log', () => {
  it('lists each recent food once, with its latest amount', async () => {
    const user = await signIn('eater@test.dev');
    for (const e of [entry(), entry({ grams: 55 }), entry({ foodId: null, name: 'Canteen menu', grams: null })]) {
      await user('PUT', `/api/food-log/${e.id}`, e);
    }
    const recent = await json<FoodEntry[]>(user('GET', '/api/food-log/recent'));
    expect(recent.map((r) => [r.name, r.grams])).toEqual([['Canteen menu', null], ['Egg', 55]]);
  });

  it('keeps past entries when their food is deleted', async () => {
    const user = await signIn('deleter@test.dev');
    const food = { id: crypto.randomUUID(), name: 'Stew', kcal: 120, protein: 9, carbs: 10, fat: 5, servingName: null, servingGrams: null };
    await user('PUT', `/api/foods/${food.id}`, food);
    const e = entry({ foodId: food.id, name: 'Stew' });
    await user('PUT', `/api/food-log/${e.id}`, e);
    await user('DELETE', `/api/foods/${food.id}`);
    expect(await json(user('GET', '/api/food-log?day=2026-01-10'))).toEqual([{ ...e, foodId: null }]);
  });
});

it('deleting the account removes the data and ends the session', async () => {
  const user = await signIn('leaver@test.dev');
  const w = workout();
  await user('PUT', `/api/workouts/${w.id}`, w);
  expect((await user('DELETE', '/api/me')).status).toBe(200);
  expect((await user('GET', '/api/me')).status).toBe(401);
  const back = await signIn('leaver@test.dev');
  expect(await json(back('GET', '/api/workouts'))).toEqual({ workouts: [], nextCursor: null });
});
