import { Link } from 'react-router';
import type { Workout } from '../../../shared/schemas.ts';
import { useLibrary, usePendingWorkouts } from '../../lib/data.ts';
import { dayLabel, toDay } from '../../lib/days.ts';
import { countSets, secondsOf } from '../../lib/training.ts';
import { formatMinutes } from '../../lib/units.ts';

export function WorkoutRow({ workout }: { workout: Workout }) {
  const { exerciseById } = useLibrary();
  const pending = usePendingWorkouts().find((p) => p.data.id === workout.id);
  const sets = countSets(workout);
  return (
    <li>
      <Link to={`/workouts/${workout.id}`} className="block py-3.5">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate text-lg font-bold">{workout.name}</span>
          <span className="shrink-0 text-[0.9375rem] text-ink-soft">{dayLabel(toDay(new Date(workout.finishedAt)))}</span>
        </span>
        <span className="line-clamp-1 text-[0.9375rem] text-ink-soft">
          {sets} {sets === 1 ? 'set' : 'sets'} in {formatMinutes(secondsOf(workout))}: {workout.exercises.map((e) => exerciseById.get(e.exerciseId)?.name).join(', ')}
        </span>
        {pending && (
          <span className={`text-[0.9375rem] font-semibold ${pending.failed ? 'text-danger' : ''}`}>
            {pending.failed ? 'Not uploaded, open to see why' : 'On this phone, waiting to upload'}
          </span>
        )}
      </Link>
    </li>
  );
}
