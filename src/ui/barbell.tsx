/**
 * The loaded bar: the one drawing that runs through the whole app.
 * Sets, training days and calories all show up as plates on a barbell.
 */
import type { ReactNode } from 'react';

const Shaft = () => <span aria-hidden className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-hero-track" />;

/** The stopper at the left end, where plates start. */
const Collar = () => <span aria-hidden className="relative z-1 mr-0.5 h-5 w-1.5 shrink-0 rounded-full bg-on-hero-soft" />;

/** Plates that fill a bar up to a target. Widths are shares of the whole bar, from 0 to 1. */
export function LoadBar({ label, plates, marker }: {
  label: string;
  plates: { key: string; share: number; className: string }[];
  /** Where the target sits once you have gone past it, from 0 to 1 */
  marker?: number;
}) {
  return (
    <div role="img" aria-label={label} className="relative flex h-9 items-center">
      <Shaft />
      <Collar />
      <div className="relative flex h-7 flex-1 gap-0.5">
        {plates.filter((p) => p.share > 0).map((p) => (
          <span
            key={p.key}
            className={`h-full min-w-1 rounded-[5px] transition-[width] duration-300 ${p.className}`}
            style={{ width: `${p.share * 100}%` }}
          />
        ))}
        {marker !== undefined && (
          <span className="absolute -inset-y-1 w-0.5 bg-on-hero" style={{ left: `${marker * 100}%` }} />
        )}
      </div>
    </div>
  );
}

/** One slot per set, grouped by exercise. A plate slides on when the set is done. */
export function SetBar({ groups }: { groups: boolean[][] }) {
  const all = groups.flat();
  return (
    <div
      role="img"
      aria-label={`${all.filter(Boolean).length} de ${all.length} series hechas`}
      className="relative flex h-8 items-center"
    >
      <Shaft />
      <Collar />
      <div className="relative flex h-6 flex-1 gap-1.5 overflow-hidden">
        {groups.map((sets, g) => (
          <div key={g} className="flex min-w-0 gap-0.5" style={{ flexGrow: sets.length, flexBasis: 0 }}>
            {sets.map((done, i) => (
              <span key={i} className="min-w-0 max-w-9 flex-1">
                {done && <span className="plate-in block h-full rounded-[4px] bg-primary" />}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Seven places on the bar, with a plate on the days that count. */
export function WeekBar({ days }: { days: { key: string; name: string; letter: ReactNode; on: boolean; today: boolean }[] }) {
  return (
    <div>
      <div aria-hidden className="relative flex h-12 items-center">
        <Shaft />
        <div className="relative flex flex-1">
          {days.map((d) => (
            <span key={d.key} className="flex flex-1 justify-center">
              <span className={d.on ? 'plate-in h-11 w-4 rounded-[5px] bg-primary' : 'h-3.5 w-1 rounded-full bg-on-hero-soft/60'} />
            </span>
          ))}
        </div>
      </div>
      <ul className="mt-1.5 flex text-center text-sm">
        {days.map((d) => (
          <li key={d.key} className={`flex-1 ${d.today ? 'font-bold text-on-hero' : 'text-on-hero-soft'}`}>
            <span aria-hidden>{d.letter}</span>
            <span className="sr-only">{d.name}: {d.on ? 'entrenaste' : 'sin entrenamiento'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
