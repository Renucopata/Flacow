import { useEffect, useRef } from 'react';
import { updateActive } from '../../lib/local.ts';
import type { ActiveWorkout } from '../../lib/training.ts';
import { formatDuration } from '../../lib/units.ts';
import { Sheet } from '../../ui/sheet.tsx';
import { useNow } from './elapsed.tsx';

const setRest = (rest: ActiveWorkout['rest']) => updateActive((w) => ({ ...w, rest }));

/** Counts towards a moment in time, so locking the phone or leaving the app does not stop it. */
export function RestTimer({ rest }: { rest: NonNullable<ActiveWorkout['rest']> }) {
  const left = (rest.endsAt - useNow()) / 1000;
  const over = left <= 0;
  const buzzed = useRef(over);

  useEffect(() => {
    if (!over) buzzed.current = false;
    else if (!buzzed.current) {
      buzzed.current = true;
      navigator.vibrate?.([200, 100, 200]);
    }
  }, [over]);

  // Clears itself a little after the end
  const stale = left < -20;
  useEffect(() => { if (stale) setRest(null); }, [stale]);

  const shift = (by: number) => {
    const endsAt = Math.max(Date.now(), rest.endsAt) + by * 1000;
    setRest(endsAt <= Date.now() ? null : { endsAt, seconds: Math.max(rest.seconds + by, 1) });
  };
  const small = 'min-h-12 rounded-full bg-hero-track px-3.5 font-semibold tabular-nums';

  return (
    <div className={`on-hero fixed inset-x-0 bottom-0 z-10 mx-auto max-w-[30rem] overflow-hidden rounded-t-lg bg-hero pb-[env(safe-area-inset-bottom)] text-on-hero`}>
      <div aria-hidden className="h-1.5 bg-hero-track">
        <div className="h-full bg-primary transition-[width] duration-1000 ease-linear" style={{ width: `${Math.max(0, Math.min(1, left / rest.seconds)) * 100}%` }} />
      </div>
      <div className="flex items-center justify-between gap-2 px-5 py-3">
        <p role="timer" aria-label="Descanso" className="display text-3xl tabular-nums">{over ? '¡Dale!' : formatDuration(Math.ceil(left))}</p>
        <div className="flex gap-1.5">
          <button type="button" className={small} aria-label="15 segundos menos" onClick={() => shift(-15)}>−15</button>
          <button type="button" className={small} aria-label="15 segundos más" onClick={() => shift(15)}>+15</button>
          <button type="button" className={small} onClick={() => setRest(null)}>Saltar</button>
        </div>
      </div>
    </div>
  );
}

const choices = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300];

export function RestSheet({ seconds, onChange, onClose }: { seconds: number; onChange: (seconds: number) => void; onClose: () => void }) {
  return (
    <Sheet title="Descanso entre series" onClose={onClose}>
      <p className="mb-4 text-ink-soft">El tiempo empieza cuando marcas una serie.</p>
      <div className="grid grid-cols-3 gap-2">
        {choices.map((s) => (
          <button
            key={s} type="button" aria-pressed={s === seconds} onClick={() => onChange(s)}
            className="min-h-13 rounded-full bg-muted text-lg font-semibold tabular-nums aria-pressed:bg-ink aria-pressed:text-surface"
          >
            {s ? formatDuration(s) : 'No'}
          </button>
        ))}
      </div>
    </Sheet>
  );
}
