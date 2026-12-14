import { ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { useExerciseHistory, useLastSets, useLibrary, usePendingWorkouts, useProfile } from '../../lib/data.ts';
import { dayLabel, toDay } from '../../lib/days.ts';
import { describeSet, progressMetric } from '../../lib/training.ts';
import { ErrorText } from '../../ui/controls.tsx';
import { Loading, SectionTitle, SubScreen } from '../../ui/screen.tsx';
import { ProgressChart } from './progress-chart.tsx';

/** Every exercise done at least once, latest first. */
export function ExerciseList() {
  const last = useLastSets();
  const { exerciseById } = useLibrary();
  const done = Object.entries(last).sort(([, a], [, b]) => b.finishedAt.localeCompare(a.finishedAt));
  return (
    <SubScreen title="Progreso">
      <ul className="divide-y divide-line">
        {done.map(([id, { finishedAt }]) => (
          <li key={id}>
            <Link to={`/exercises/${id}`} className="flex min-h-16 items-center justify-between gap-3">
              <span>
                <span className="block text-lg font-bold">{exerciseById.get(id)?.name}</span>
                <span className="text-[0.9375rem] text-ink-soft">{dayLabel(toDay(new Date(finishedAt)))}</span>
              </span>
              <ChevronRight size={22} />
            </Link>
          </li>
        ))}
      </ul>
      {!done.length && <p className="text-ink-soft">Termina un entrenamiento y tus ejercicios aparecen aquí.</p>}
    </SubScreen>
  );
}

export function ExerciseProgress() {
  const { id = '' } = useParams();
  const units = useProfile();
  const exercise = useLibrary().exerciseById.get(id);
  const { data, error } = useExerciseHistory(id);
  const pending = usePendingWorkouts();

  const history = useMemo(() => {
    const waiting = pending.flatMap(({ data: w }) =>
      w.exercises.filter((e) => e.exerciseId === id).map((e) => ({ workoutId: w.id, workoutName: w.name, finishedAt: w.finishedAt, sets: e.sets })));
    const saved = (data ?? []).filter((h) => !waiting.some((w) => w.workoutId === h.workoutId));
    return [...waiting, ...saved].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
  }, [data, pending, id]);

  if (!exercise) return <SubScreen title="Ejercicio" back="/exercises"><Loading /></SubScreen>;

  const metric = progressMetric(exercise, units);
  const points = history
    .map((h) => ({ at: h.finishedAt, value: metric.of(h.sets.filter((s) => s.type !== 'warmup')) }))
    .filter((p) => p.value > 0).reverse();
  const best = Math.max(0, ...points.map((p) => p.value));

  return (
    <SubScreen
      title={exercise.name} back="/exercises"
      header={best > 0 && (
        <p className="mt-3">
          <span className="display block text-4xl">{metric.format(best)}</span>
          <span className="text-on-hero-soft">Tu mejor marca</span>
        </p>
      )}
    >
      {error && !history.length && <ErrorText>{error.message}</ErrorText>}
      {!data && !error && !history.length && <Loading />}
      {data && !history.length && <p className="text-ink-soft">Todavía sin registros. Agrega {exercise.name} a un entrenamiento para empezar el gráfico.</p>}

      {points.length > 1 && (
        <>
          <SectionTitle>{metric.label}</SectionTitle>
          <ProgressChart label={`${metric.label}, ${exercise.name}`} points={points} format={metric.format} duration={exercise.kind === 'duration'} />
        </>
      )}
      {history.length > 0 && (
        <>
          <SectionTitle>Historial</SectionTitle>
          <ul className="divide-y divide-line">
            {history.map((h, i) => (
              <li key={`${h.workoutId}-${i}`}>
                <Link to={`/workouts/${h.workoutId}`} className="block py-3.5">
                  <span className="flex justify-between gap-3">
                    <span className="font-bold">{dayLabel(toDay(new Date(h.finishedAt)))}</span>
                    <span className="truncate text-ink-soft">{h.workoutName}</span>
                  </span>
                  <span className="flex flex-wrap gap-x-2 tabular-nums">
                    {h.sets.map((s, n) => <span key={n}>{describeSet(s, exercise, units)}{n < h.sets.length - 1 && ','}</span>)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </SubScreen>
  );
}
