import { ChevronRight, Play, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { brand } from '../../../brand/brand.ts';
import type { Routine } from '../../../shared/schemas.ts';
import { useLastSets, useLibrary, useProfile, useRoutines, useWorkouts } from '../../lib/data.ts';
import { toDay, today, weekdayLetter, weekdayName, weekOf } from '../../lib/days.ts';
import { getActive, setActive, useActive } from '../../lib/local.ts';
import { startWorkout } from '../../lib/training.ts';
import { uuid } from '../../lib/uuid.ts';
import { WeekBar } from '../../ui/barbell.tsx';
import { Button, buttonClass } from '../../ui/controls.tsx';
import { Hero, Logo, SectionTitle } from '../../ui/screen.tsx';
import { toast } from '../../ui/toast.tsx';
import { Elapsed } from './elapsed.tsx';
import { starters } from './starters.ts';
import { WorkoutRow } from './workout-row.tsx';

export function TrainHome() {
  const navigate = useNavigate();
  const { name } = useProfile();
  const active = useActive();
  const { data: routines } = useRoutines();
  const { workouts } = useWorkouts();
  const logged = Object.keys(useLastSets()).length;

  const start = (routine?: Routine) => {
    if (getActive()) toast('Primero termina el entrenamiento en curso');
    else setActive(startWorkout(new Date(), routine));
    void navigate('/workout');
  };

  const now = today();
  const week = weekOf(now);
  const trained = workouts.map((w) => toDay(new Date(w.finishedAt)));
  const count = trained.filter((day) => week.includes(day)).length;

  return (
    <>
      <Hero className="rounded-b-lg pb-7">
        <div className="flex items-center gap-2.5">
          <Logo />
          <span className="display text-xl">{brand.name}</span>
        </div>
        <h1 className="display mt-7 text-[2.125rem] text-balance">
          {count === 0 ? `¿Entrenamos, ${name}?` : `${count} ${count === 1 ? 'entrenamiento' : 'entrenamientos'} esta semana`}
        </h1>
        <div className="mt-4">
          <WeekBar
            days={week.map((day) => ({
              key: day, letter: weekdayLetter(day), name: weekdayName(day), on: trained.includes(day), today: day === now,
            }))}
          />
        </div>
        {active ? (
          <Link to="/workout" className={`${buttonClass('primary')} mt-6 w-full justify-between!`}>
            <span className="truncate">Continuar: {active.name}</span>
            <span className="tabular-nums"><Elapsed since={active.startedAt} /></span>
          </Link>
        ) : (
          <Button className="mt-6 w-full" onClick={() => start()}>Empezar a entrenar</Button>
        )}
      </Hero>

      <main className="px-5 pt-7">
        <SectionTitle
          action={!!routines?.length && (
            <Link to={`/routines/${uuid()}`} className={buttonClass('quiet', 'small')}><Plus size={18} />Nueva</Link>
          )}
        >
          Tus rutinas
        </SectionTitle>

        {routines?.length === 0 && <NoRoutines />}
        <ul className="grid gap-2.5">
          {routines?.map((r) => <RoutineRow key={r.id} routine={r} onStart={() => start(r)} />)}
        </ul>

        {workouts.length > 0 && (
          <>
            <SectionTitle action={workouts.length > 3 && <Link to="/workouts" className={buttonClass('quiet', 'small')}>Ver todos</Link>}>
              Últimos entrenamientos
            </SectionTitle>
            <ul className="divide-y divide-line">
              {workouts.slice(0, 3).map((w) => <WorkoutRow key={w.id} workout={w} />)}
            </ul>
          </>
        )}

        {logged > 0 && (
          <Link to="/exercises" className="mt-6 flex min-h-14 items-center justify-between rounded-md bg-muted px-5 font-semibold">
            Progreso por ejercicio<ChevronRight size={22} />
          </Link>
        )}
      </main>
    </>
  );
}

function RoutineRow({ routine, onStart }: { routine: Routine; onStart: () => void }) {
  const { exerciseById } = useLibrary();
  const names = routine.exercises.map((e) => exerciseById.get(e.exerciseId)?.name).filter(Boolean);
  return (
    <li className="flex items-center rounded-md bg-surface pr-3">
      <Link to={`/routines/${routine.id}`} aria-label={`Editar ${routine.name}`} className="min-w-0 flex-1 py-4 pl-5">
        <span className="block truncate text-lg font-bold">{routine.name}</span>
        <span className="line-clamp-2 text-[0.9375rem] text-ink-soft">{names.join(', ')}</span>
      </Link>
      <button type="button" aria-label={`Empezar ${routine.name}`} onClick={onStart} className="ml-3 grid size-13 shrink-0 place-items-center rounded-full bg-ink text-primary active:opacity-85">
        <Play size={22} fill="currentColor" className="ml-0.5" />
      </button>
    </li>
  );
}

function NoRoutines() {
  return (
    <div>
      <p className="text-ink-soft">Crea tu rutina una vez y empiézala con un toque. Elige una para ajustarla o arma la tuya.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {starters.map((s) => (
          <Link key={s.name} to={`/routines/${uuid()}?from=${encodeURIComponent(s.name)}`} className={`${buttonClass('ink', 'medium')} px-5!`}>{s.name}</Link>
        ))}
        <Link to={`/routines/${uuid()}`} className={`${buttonClass('quiet', 'medium')} px-5!`}><Plus size={18} />La mía</Link>
      </div>
    </div>
  );
}
