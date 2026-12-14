import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { meals, type FoodEntry } from '../../../shared/schemas.ts';
import { useFoodLog, useLibrary, useProfile } from '../../lib/data.ts';
import { addDays, dayLabel, today } from '../../lib/days.ts';
import { describeAmount, kcalShares, mealNames, sum } from '../../lib/nutrition.ts';
import { formatNumber } from '../../lib/units.ts';
import { LoadBar } from '../../ui/barbell.tsx';
import { Button, buttonClass, ErrorText, IconButton } from '../../ui/controls.tsx';
import { Hero } from '../../ui/screen.tsx';
import { EntrySheet } from './entry-sheet.tsx';
import { TargetsSheet } from './targets-sheet.tsx';

export function FoodDay() {
  const [params, setParams] = useSearchParams();
  const day = params.get('day') ?? today();
  const go = (to: string) => setParams(to === today() ? {} : { day: to }, { replace: true });

  const profile = useProfile();
  const { foodById } = useLibrary();
  const { data: entries = [], error, isPending } = useFoodLog(day);
  const [editing, setEditing] = useState<FoodEntry | null>(null);
  const [targets, setTargets] = useState(false);

  const total = sum(entries);
  const target = profile.kcalTarget;
  const left = target === null ? null : Math.round(target - total.kcal);
  // Past the target the bar shows everything eaten, with a mark where the target was
  const scale = Math.max(total.kcal, target ?? 0) || 1;
  const shares = kcalShares(total);
  const macros = [
    { key: 'protein', name: 'Proteína', eaten: total.protein, target: profile.proteinTarget, color: 'bg-protein' },
    { key: 'carbs', name: 'Carbos', eaten: total.carbs, target: profile.carbsTarget, color: 'bg-carbs' },
    { key: 'fat', name: 'Grasa', eaten: total.fat, target: profile.fatTarget, color: 'bg-fat' },
  ] as const;

  return (
    <>
      <Hero className="rounded-b-lg pb-7">
        <div className="flex items-center justify-between">
          <IconButton label="Día anterior" className="-ml-3" onClick={() => go(addDays(day, -1))}><ChevronLeft size={26} /></IconButton>
          <button type="button" className="min-h-11 px-3 text-lg font-bold" onClick={() => go(today())}>{dayLabel(day)}</button>
          <IconButton label="Día siguiente" className="-mr-3" onClick={() => go(addDays(day, 1))}><ChevronRight size={26} /></IconButton>
        </div>

        <div className="mt-4 flex items-end justify-between gap-4">
          <h1>
            <span className="display block text-[3.25rem]">{formatNumber(total.kcal)}</span>
            <span className="text-on-hero-soft">{target === null ? 'kcal consumidas' : `de ${formatNumber(target)} kcal`}</span>
          </h1>
          {left !== null && (
            <p className="text-right">
              <span className="display block text-2xl">{formatNumber(Math.abs(left))}</span>
              <span className="text-on-hero-soft">{left >= 0 ? 'restantes' : 'de más'}</span>
            </p>
          )}
        </div>

        <div className="mt-4">
          <LoadBar
            label={`Calorías: ${macros.map((m) => `${Math.round(shares[m.key])} de ${m.name.toLowerCase()}`).join(', ')}`}
            plates={[
              ...macros.map((m) => ({ key: m.key, share: shares[m.key] / scale, className: m.color })),
              { key: 'other', share: shares.other / scale, className: 'bg-on-hero-soft' },
            ]}
            marker={target !== null && total.kcal > target ? target / scale : undefined}
          />
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-3">
          {macros.map((m) => (
            <div key={m.key}>
              <dt className="flex items-center gap-1.5 text-[0.9375rem] text-on-hero-soft"><span aria-hidden className={`h-4 w-2 rounded-[3px] ${m.color}`} />{m.name}</dt>
              <dd className="mt-0.5 whitespace-nowrap max-[360px]:text-sm"><span className="text-xl font-bold max-[360px]:text-base">{formatNumber(m.eaten)}</span>{m.target !== null && <span className="text-on-hero-soft"> / {m.target}</span>} g</dd>
            </div>
          ))}
        </dl>
        {shares.other >= 1 && (
          <p className="mt-3 flex items-center gap-1.5 text-[0.9375rem] text-on-hero-soft">
            <span aria-hidden className="h-4 w-2 rounded-[3px] bg-on-hero-soft" />{formatNumber(shares.other)} kcal sin macros registrados
          </p>
        )}

        {target === null && (
          <button type="button" onClick={() => setTargets(true)} className="mt-5 min-h-12 w-full rounded-full bg-hero-track font-semibold">Definir objetivo diario</button>
        )}
      </Hero>

      <main className="px-5 pt-5">
        {error && !entries.length && <ErrorText>{error.message}</ErrorText>}
        <Link to={`/food/add?day=${day}`} className={`${buttonClass('primary')} w-full`}><Plus size={22} />Agregar comida</Link>

        {!isPending && !entries.length && !error && (
          <p className="mt-6 text-center text-ink-soft">{day === today() ? 'Todavía no registraste nada hoy.' : 'No hay nada registrado este día.'}</p>
        )}
        {meals.map((meal) => {
          const items = entries.filter((e) => e.meal === meal);
          if (!items.length) return null;
          return (
            <section key={meal} className="mt-7">
              <div className="flex items-baseline justify-between border-b border-line pb-2">
                <h2 className="display text-xl">{mealNames[meal]}</h2>
                <span className="font-semibold tabular-nums">{formatNumber(sum(items).kcal)} kcal</span>
              </div>
              <ul className="divide-y divide-line">
                {items.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => setEditing(e)} className="flex min-h-15 w-full items-center justify-between gap-4 py-2 text-left">
                      <span className="min-w-0">
                        <span className="block font-semibold">{e.name}</span>
                        <span className="text-[0.9375rem] text-ink-soft">{e.grams === null ? `${formatNumber(e.protein)} g de proteína` : describeAmount(e.grams, foodById.get(e.foodId ?? ''))}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">{formatNumber(e.kcal)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {target !== null && <Button look="plain" size="small" className="mt-6 w-full" onClick={() => setTargets(true)}>Cambiar objetivo diario</Button>}
      </main>

      {editing && <EntrySheet entry={editing} onClose={() => setEditing(null)} />}
      {targets && <TargetsSheet onClose={() => setTargets(false)} />}
    </>
  );
}
