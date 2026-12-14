import { useWorkouts } from '../../lib/data.ts';
import { Button } from '../../ui/controls.tsx';
import { Loading, SubScreen } from '../../ui/screen.tsx';
import { WorkoutRow } from './workout-row.tsx';

export function WorkoutHistory() {
  const { workouts, isPending, hasNextPage, fetchNextPage, isFetchingNextPage } = useWorkouts();
  return (
    <SubScreen title="Entrenamientos">
      {isPending && !workouts.length && <Loading />}
      {!isPending && !workouts.length && <p className="text-ink-soft">Aquí aparecen los entrenamientos que termines.</p>}
      <ul className="divide-y divide-line">{workouts.map((w) => <WorkoutRow key={w.id} workout={w} />)}</ul>
      {hasNextPage && (
        <Button look="quiet" className="mt-5 w-full" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          Ver más antiguos
        </Button>
      )}
    </SubScreen>
  );
}
