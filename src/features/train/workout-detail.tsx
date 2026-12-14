import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../lib/api.ts';
import { deleteWorkout, useLibrary, useProfile, useWorkout } from '../../lib/data.ts';
import { dayLabel, toDay } from '../../lib/days.ts';
import { flush, getActive, setActive } from '../../lib/local.ts';
import { countSets, describeSet, reopenWorkout, secondsOf, volumeKg } from '../../lib/training.ts';
import { formatMinutes, formatNumber, kgToUnit, typed } from '../../lib/units.ts';
import { Button, ErrorText } from '../../ui/controls.tsx';
import { Loading, SubScreen } from '../../ui/screen.tsx';
import { Sheet } from '../../ui/sheet.tsx';
import { toast, toastError } from '../../ui/toast.tsx';
import { typeNames } from './set-row.tsx';

export function WorkoutDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const units = useProfile();
  const { exerciseById } = useLibrary();
  const { workout, pending, error } = useWorkout(id);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!workout) {
    return (
      <SubScreen title="Entrenamiento">
        {error ? <ErrorText>{error instanceof ApiError && error.status === 404 ? 'Este entrenamiento ya no existe.' : error.message}</ErrorText> : <Loading />}
      </SubScreen>
    );
  }

  const volume = kgToUnit(volumeKg(workout), units.weightUnit);
  const started = new Date(workout.startedAt);
  const facts = [
    ['Tiempo', formatMinutes(secondsOf(workout))],
    ['Series', String(countSets(workout))],
    ...(volume > 0 ? [['Levantado', `${formatNumber(volume)} ${units.weightUnit}`]] : []),
  ];

  const correct = () => {
    if (getActive()) {
      toast('Primero termina el entrenamiento en curso');
      return;
    }
    setActive(reopenWorkout(workout));
    void navigate('/workout');
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteWorkout(workout.id);
      toast('Entrenamiento eliminado');
      void navigate('/', { replace: true });
    } catch (e) {
      toastError(e);
      setBusy(false);
    }
  };

  return (
    <SubScreen
      title={workout.name}
      header={
        <>
          <p className="mt-1 text-on-hero-soft">
            {dayLabel(toDay(started))}, {started.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
          </p>
          <dl className="mt-4 flex gap-8">
            {facts.map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-sm text-on-hero-soft">{label}</dt>
                <dd className="display text-xl">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      }
    >
      {pending && (
        <div className={`mb-6 rounded-sm px-4 py-3 ${pending.failed ? 'bg-danger-soft' : 'bg-muted'}`}>
          <p>{pending.failed ? `Este entrenamiento está a salvo en tu teléfono, pero el servidor no lo aceptó: ${pending.failed}` : 'Guardado en este teléfono. Se sube cuando tengas señal.'}</p>
          <Button look="plain" size="small" className="px-0!" onClick={() => void flush({ retryFailed: true })}>Intentar ahora</Button>
        </div>
      )}
      {workout.note && <p className="mb-6 whitespace-pre-line">{workout.note}</p>}

      <div className="grid gap-7">
        {workout.exercises.map((e, i) => {
          const exercise = exerciseById.get(e.exerciseId);
          if (!exercise) return null;
          return (
            <section key={i}>
              <h2 className="text-lg font-bold">
                <Link to={`/exercises/${exercise.id}`} className="inline-flex min-h-11 items-center underline decoration-line decoration-2 underline-offset-4">{exercise.name}</Link>
              </h2>
              {e.note && <p className="mb-2 text-ink-soft">{e.note}</p>}
              <ol className="divide-y divide-line">
                {e.sets.map((s, n) => {
                  const extras = [s.type !== 'normal' && typeNames[s.type], s.effort !== null && `Esfuerzo ${typed(s.effort)}`].filter(Boolean).join(', ');
                  return (
                    <li key={n} className="py-2.5">
                      <span className="flex items-baseline gap-4">
                        <span className="w-5 text-ink-soft tabular-nums">{n + 1}</span>
                        <span className="flex-1 font-semibold tabular-nums">{describeSet(s, exercise, units)}</span>
                        <span className="text-[0.9375rem] text-ink-soft">{extras}</span>
                      </span>
                      {s.note && <span className="block pl-9 text-[0.9375rem] text-ink-soft">{s.note}</span>}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>

      <div className="mt-10 grid grid-cols-2 gap-2.5">
        <Button look="quiet" size="medium" onClick={correct}>Corregir</Button>
        <Button look="danger" size="medium" onClick={() => setDeleting(true)}>Eliminar</Button>
      </div>

      {deleting && (
        <Sheet title="¿Eliminar este entrenamiento?" onClose={() => setDeleting(false)}>
          <p className="mb-5 text-ink-soft">Desaparece de tu historial y tu progreso. No se puede deshacer.</p>
          <Button look="danger" className="w-full" disabled={busy} onClick={() => void remove()}>Eliminar entrenamiento</Button>
        </Sheet>
      )}
    </SubScreen>
  );
}
